import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import App from '@/app/App';
import {
  asPantryGroup,
  checkRecipeAvailability,
  convertPantryQty,
  type PantryItem,
} from '@/features/pantry/api/pantryApi';

import { parseRecipeDetail } from '@/features/recipes/api/recipeApi';
import { colors } from '@/theme/tokens';

import { createFakeSupabase, fakeSession } from './helpers/fakeSupabase';
import { detailRow } from './helpers/recipeFixtures';

const ENV = { url: 'https://bdhphjwhagygbwtfhhxn.supabase.co', key: 'sb_publishable_test' };
const USER = '44444444-4444-4444-8444-444444444444';

const ING_BEEF = 'ing-beef-1';
const ING_EGG = 'ing-egg-2';
const ING_SALT = 'ing-salt-3';

const CATALOG_INGREDIENTS = [
  { id: ING_BEEF, name: 'Thịt bò', slug: 'thit-bo', aliases: ['bò'], common_units: ['g', 'kg'], pantry_group: 'meat_seafood' },
  { id: ING_EGG, name: 'Trứng gà', slug: 'trung-ga', aliases: ['trứng'], common_units: ['quả'], pantry_group: 'meat_seafood' },
  { id: ING_SALT, name: 'Muối', slug: 'muoi', aliases: [], common_units: ['g', 'muỗng cà phê'], pantry_group: 'spices' },
];

const RECIPE_SEARCH = {
  id: 'r1',
  slug: '001-bo-ne',
  name: 'Bò né',
  category_slug: 'mon_chinh',
  category_name: 'Món chính',
  difficulty: 'easy',
  default_servings: 2,
  prep_time_minutes: 10,
  cook_time_minutes: 15,
  cover_image_path: null,
  description: null,
};

function pantryRecipeDetail() {
  return detailRow({
    id: 'r1',
    slug: '001-bo-ne',
    name: 'Bò né',
    default_servings: 2,
    recipe_ingredients: [
      { sort_order: 1, quantity: 300, unit: 'g', quantity_basis: 'book', preparation_note: null, quantity_note: null, is_optional: false, ingredient: { id: ING_BEEF, name: 'Thịt bò' } },
      { sort_order: 2, quantity: 2, unit: 'quả', quantity_basis: 'book', preparation_note: null, quantity_note: null, is_optional: false, ingredient: { id: ING_EGG, name: 'Trứng gà' } },
      { sort_order: 3, quantity: null, unit: null, quantity_basis: 'to_taste', preparation_note: null, quantity_note: null, is_optional: true, ingredient: { id: ING_SALT, name: 'Muối' } },
    ],
    recipe_steps: [
      { step_number: 1, instruction: 'Áp chảo thịt bò và trứng.', timer_enabled: false, duration_seconds: null },
    ],
  });
}

type Seed = { ingredient_id: string; quantity: number | null; unit: string | null }[];

function setup(pantrySeed: Seed = []) {
  const fake = createFakeSupabase(fakeSession({ id: USER }));
  fake.catalog.categories = [{ slug: 'mon_chinh', name: 'Món chính' }];
  fake.catalog.ingredients = CATALOG_INGREDIENTS;
  fake.catalog.recipes = [RECIPE_SEARCH];
  fake.catalog.details['001-bo-ne'] = pantryRecipeDetail();
  fake.tables.user_pantry = pantrySeed.map((p, idx) => ({
    id: `p-${idx + 1}`,
    user_id: USER,
    ingredient_id: p.ingredient_id,
    quantity: p.quantity,
    unit: p.unit,
    created_at: '2026-11-24T00:00:00Z',
    updated_at: '2026-11-24T00:00:00Z',
  }));
  render(<App rawEnv={ENV} createClient={() => fake.client} />);
  return fake;
}

describe('pantry domain helpers', () => {
  it('validates DB pantry_group values and falls back to dry_other', () => {
    expect(asPantryGroup('meat_seafood')).toBe('meat_seafood');
    expect(asPantryGroup('vegetables')).toBe('vegetables');
    expect(asPantryGroup('spices')).toBe('spices');
    expect(asPantryGroup('dry_other')).toBe('dry_other');
    expect(asPantryGroup('self_prepared')).toBe('self_prepared');
    expect(asPantryGroup(null)).toBe('dry_other');
    expect(asPantryGroup('unknown')).toBe('dry_other');
  });

  it('converts compatible units and rejects incompatible ones', () => {
    expect(convertPantryQty(1.5, 'kg', 'g')).toBe(1500);
    expect(convertPantryQty(500, 'g', 'kg')).toBe(0.5);
    expect(convertPantryQty(2, 'lít', 'ml')).toBe(2000);
    expect(convertPantryQty(100, 'g', 'quả')).toBeNull();
  });
});

describe('pantry tab & shopping transfer', () => {
  it('adds canonical ingredient with common unit, groups it, edits and deletes via modal', async () => {
    const fake = setup();
    fireEvent.press(await screen.findByRole('button', { name: /^Chợ & Tủ/ }));
    fireEvent.press(await screen.findByTestId('segment-pantry'));
    expect(await screen.findByTestId('pantry-empty')).toBeTruthy();

    fireEvent.press(screen.getByTestId('open-pantry-add-btn'));
    expect(await screen.findByTestId('pantry-add-modal')).toBeTruthy();

    fireEvent.changeText(screen.getByLabelText('Chọn nguyên liệu chuẩn'), 'thit bo');
    fireEvent.press(await screen.findByRole('button', { name: 'Chọn Thịt bò' }));

    fireEvent.changeText(screen.getByLabelText('Số lượng trong tủ'), '500');
    fireEvent.press(screen.getByRole('button', { name: 'g' }));
    fireEvent.press(screen.getByRole('button', { name: 'Thêm vào tủ lạnh' }));

    expect(await screen.findByTestId('pantry-group-meat_seafood')).toBeTruthy();
    expect(screen.getByText('500 g')).toBeTruthy();
    expect(fake.tables.user_pantry).toHaveLength(1);

    // Open detail modal to edit quantity
    fireEvent.press(screen.getByRole('button', { name: 'Thịt bò, 500 g' }));
    expect(await screen.findByTestId('pantry-edit-modal')).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText('Số lượng hiện có'), '800');
    fireEvent.press(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    expect(await screen.findByText('800 g')).toBeTruthy();
    expect(screen.queryByTestId('pantry-edit-modal')).toBeNull();

    // Reopen and delete
    fireEvent.press(screen.getByRole('button', { name: 'Thịt bò, 800 g' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Xóa khỏi tủ lạnh' }));
    expect(await screen.findByTestId('pantry-empty')).toBeTruthy();
  });

  it('moves checked shopping items into pantry atomically', async () => {
    const fake = setup([{ ingredient_id: ING_BEEF, quantity: 200, unit: 'g' }]);
    fake.tables.shopping_lists = [{ id: 'l1', user_id: USER, name: 'Danh sách mua sắm', created_at: '2026-11-24T00:00:00Z' }];
    fake.tables.shopping_list_items = [
      { id: 's1', shopping_list_id: 'l1', ingredient_id: ING_BEEF, label: 'Thịt bò', quantity: 1, unit: 'kg', note: null, is_checked: true, sort_order: 0 },
      { id: 's2', shopping_list_id: 'l1', ingredient_id: ING_EGG, label: 'Trứng gà', quantity: 4, unit: 'quả', note: null, is_checked: true, sort_order: 1 },
    ];

    fireEvent.press(await screen.findByRole('button', { name: /^Chợ & Tủ/ }));
    expect(await screen.findByTestId('move-to-pantry-btn')).toBeTruthy();

    // Uncheck Trứng gà from moving, only move Thịt bò
    fireEvent.press(screen.getByRole('checkbox', { name: 'Chọn cất Trứng gà vào tủ lạnh' }));
    fireEvent.press(screen.getByRole('button', { name: 'Cất vào tủ lạnh (1)' }));
    const moveModal = await screen.findByTestId('move-to-pantry-modal');
    expect(moveModal).toBeTruthy();
    await within(moveModal).findByText('Thịt bò');
    fireEvent.press(screen.getByTestId('confirm-move-pantry-btn'));

    expect(await screen.findByText('Đã cất 1 món vào tủ lạnh.')).toBeTruthy();
    expect(screen.queryByTestId('move-to-pantry-modal')).toBeNull();
    // Beef merged: 200g + 1kg = 1200g; s1 removed, s2 stayed
    expect(fake.tables.user_pantry.find((p) => p.ingredient_id === ING_BEEF)?.quantity).toBe(1200);
    expect(fake.tables.shopping_list_items.map((i) => i.id)).toEqual(['s2']);
  });
});

describe('ingredients kept without an amount', () => {
  it('asks no amount for spices and "vừa ăn" lines when bought', async () => {
    const fake = setup();
    fake.tables.shopping_lists = [{ id: 'l1', user_id: USER, name: 'Danh sách mua sắm', created_at: '2026-11-24T00:00:00Z' }];
    fake.tables.shopping_list_items = [
      { id: 's1', shopping_list_id: 'l1', ingredient_id: ING_SALT, label: 'Muối', quantity: 2, unit: 'thìa canh', note: null, is_checked: true, sort_order: 0 },
      { id: 's2', shopping_list_id: 'l1', ingredient_id: ING_EGG, label: 'Trứng gà', quantity: null, unit: null, note: 'vừa ăn', is_checked: true, sort_order: 1 },
    ];
    fireEvent.press(await screen.findByRole('button', { name: /^Chợ & Tủ/ }));
    fireEvent.press(await screen.findByRole('button', { name: 'Cất vào tủ lạnh (2)' }));
    const modal = await screen.findByTestId('move-to-pantry-modal');
    expect(await within(modal).findAllByText('Có sẵn, không cần số lượng')).toHaveLength(2);
    expect(within(modal).queryByLabelText('Số lượng')).toBeNull();
    fireEvent.press(screen.getByTestId('confirm-move-pantry-btn'));
    expect(await screen.findByText('Đã cất 2 món vào tủ lạnh.')).toBeTruthy();
    expect(fake.tables.user_pantry.map((p) => [p.ingredient_id, p.quantity, p.unit])).toEqual([
      [ING_SALT, null, null],
      [ING_EGG, null, null],
    ]);
    expect(fake.tables.shopping_list_items).toEqual([]);
  });

  it('adds a spice without an amount, shows "Có sẵn", and can be removed', async () => {
    const fake = setup();
    fireEvent.press(await screen.findByRole('button', { name: /^Chợ & Tủ/ }));
    fireEvent.press(await screen.findByTestId('segment-pantry'));
    fireEvent.press(await screen.findByTestId('open-pantry-add-btn'));
    fireEvent.changeText(await screen.findByLabelText('Chọn nguyên liệu chuẩn'), 'muoi');
    fireEvent.press(await screen.findByRole('button', { name: 'Chọn Muối' }));
    expect(screen.queryByLabelText('Số lượng trong tủ')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Thêm vào tủ lạnh' }));
    fireEvent.press(await screen.findByRole('button', { name: 'Muối, Có sẵn' }));
    const modal = await screen.findByTestId('pantry-edit-modal');
    expect(within(modal).queryByLabelText('Số lượng hiện có')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Lưu thay đổi' })).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Xóa khỏi tủ lạnh' }));
    expect(await screen.findByTestId('pantry-empty')).toBeTruthy();
    expect(fake.tables.user_pantry).toEqual([]);
  });
});

describe('recipe availability, warning modal, home matching & cooking deduction', () => {
  it('shows availability badges, warns when missing ingredients, and deducts pantry on finish', async () => {
    // User has 500 g beef (enough for 300 g), but NO eggs
    const fake = setup([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);

    // Home screen: filter "Nấu từ tủ lạnh"
    await screen.findByText('Bò né');
    fireEvent.press(screen.getByRole('button', { name: 'Nấu từ tủ lạnh' }));
    expect(await screen.findByText('Có 1/2 · Thiếu 1 món')).toBeTruthy();

    // Open recipe detail
    fireEvent.press(screen.getByRole('button', { name: /^Bò né\./ }));
    await screen.findByTestId('recipe-detail');
    expect(await screen.findByText('Đã có trong tủ (500 g)')).toBeTruthy();
    expect(screen.getByText('Thiếu')).toBeTruthy();

    // Press "Bắt đầu nấu" -> warns about missing eggs
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    expect(await screen.findByTestId('missing-ingredients-modal')).toBeTruthy();
    expect(within(screen.getByTestId('missing-ingredients-modal')).getByText('• Trứng gà')).toBeTruthy();

    // Continue anyway -> enters Cooking Mode
    fireEvent.press(screen.getByTestId('continue-cook-btn'));
    await screen.findByTestId('cooking-mode');

    // Finish step -> opens DeductPantryModal for beef (300 g default)
    fireEvent.press(screen.getByRole('button', { name: 'Hoàn thành' }));
    const modal = await screen.findByTestId('deduct-pantry-modal');
    expect(modal).toBeTruthy();
    expect(within(modal).getByLabelText('Số lượng trừ Thịt bò').props.value).toBe('300');

    // Edit to 250 g and confirm
    fireEvent.changeText(within(modal).getByLabelText('Số lượng trừ Thịt bò'), '250');
    fireEvent.press(screen.getByTestId('confirm-deduct-btn'));

    await screen.findByTestId('recipe-detail');
    expect(fake.tables.user_pantry.find((p) => p.ingredient_id === ING_BEEF)?.quantity).toBe(250);
  });

  it('prevents negative deduction and handles network errors safely', async () => {
    const fake = setup([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);
    fireEvent.press(await screen.findByRole('button', { name: /^Bò né\./ }));
    await screen.findByTestId('recipe-detail');
    await screen.findByText('Đã có trong tủ (500 g)');
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    fireEvent.press(await screen.findByTestId('continue-cook-btn'));
    await screen.findByTestId('cooking-mode');
    fireEvent.press(screen.getByRole('button', { name: 'Hoàn thành' }));
    const modal = await screen.findByTestId('deduct-pantry-modal');

    // Try deducting more than available (600 > 500) -> blocked client-side
    fireEvent.changeText(within(modal).getByLabelText('Số lượng trừ Thịt bò'), '600');
    fireEvent.press(screen.getByTestId('confirm-deduct-btn'));
    expect(await screen.findByTestId('deduct-pantry-error')).toHaveTextContent(/Không thể trừ âm/);

    // Valid deduction but network fails -> friendly error & Retry/Skip
    fireEvent.changeText(within(modal).getByLabelText('Số lượng trừ Thịt bò'), '500');
    fake.rpc.mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Network request failed' } });
    fireEvent.press(screen.getByTestId('confirm-deduct-btn'));
    expect(await screen.findByTestId('deduct-pantry-error')).toHaveTextContent(/Mất kết nối mạng/);
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeTruthy();

    // Retry succeeds -> depletes beef to 0 and removes it from pantry
    fireEvent.press(screen.getByTestId('confirm-deduct-btn'));
    await screen.findByTestId('recipe-detail');
    expect(fake.tables.user_pantry).toHaveLength(0);
  });
});

// Adding what a recipe still needs to the pantry, straight from the recipe page.
describe('adding to the pantry from a recipe', () => {
  const stock = (fake: ReturnType<typeof setup>, id: string) =>
    fake.tables.user_pantry.filter((p) => p.ingredient_id === id).map((p) => [p.quantity, p.unit]);
  const open = async (
    seed: Seed,
    prepare?: (fake: ReturnType<typeof setup>) => void,
  ) => {
    const fake = setup(seed);
    prepare?.(fake);
    fireEvent.press(await screen.findByRole('button', { name: /^Bò né\./ }));
    await screen.findByTestId('recipe-detail');
    return fake;
  };
  const withToTasteEgg = (fake: ReturnType<typeof setup>) => {
    const row = pantryRecipeDetail();
    Object.assign((row.recipe_ingredients as Record<string, unknown>[])[1], { quantity: null, unit: null, quantity_basis: 'to_taste' });
    fake.catalog.details['001-bo-ne'] = row;
  };

  it('adds a missing ingredient in one tap, once even when tapped twice', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);
    const add = await screen.findByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' });
    fireEvent.press(add);
    fireEvent.press(add);
    expect(await screen.findByText('Đã có trong tủ (2 quả)')).toBeTruthy();
    expect(screen.queryByTestId('notice-modal')).toBeNull(); // the row itself says so
    expect(stock(fake, ING_EGG)).toEqual([[2, 'quả']]);
    expect(screen.queryByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' })).toBeNull();
  });

  it('tops up only the shortfall, at the servings on screen and in the stock unit', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 0.1, unit: 'kg' }]);
    fireEvent.press(await screen.findByRole('button', { name: 'Tăng khẩu phần' })); // 3 people: 450 g
    fireEvent.press(await screen.findByRole('button', { name: 'Thêm Thịt bò vào tủ lạnh' }));
    await waitFor(() => expect(stock(fake, ING_BEEF)[0][0]).toBeGreaterThan(0.1));
    const [[quantity, unit]] = stock(fake, ING_BEEF);
    expect(quantity).toBeCloseTo(0.45);
    expect(unit).toBe('kg');
  });

  it('counts a "vừa ăn" line as missing until it is in the pantry, without an amount', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }], withToTasteEgg);
    await screen.findByText('Thiếu');
    const buy = screen.getByRole('button', { name: 'Thêm Trứng gà vào đi chợ' });
    fireEvent.press(buy);
    fireEvent.press(buy);
    await waitFor(() => expect(fake.tables.shopping_list_items).toHaveLength(1));
    expect(screen.getByRole('button', { name: 'Thêm Trứng gà vào đi chợ, đã thêm' })).toBeDisabled();
    expect(screen.getByText('Đã thêm')).toHaveStyle({ color: colors.success });
    expect(screen.queryByTestId('notice-modal')).toBeNull();

    fireEvent.press(screen.getByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' }));
    expect(await screen.findByText('Có sẵn')).toBeTruthy();
    expect(screen.queryByText('Thiếu')).toBeNull();
    expect(stock(fake, ING_EGG)).toEqual([[null, null]]);
  });

  it('never takes stock without an amount for a line that needs one', () => {
    const recipe = parseRecipeDetail(pantryRecipeDetail()); // 300 g beef, 2 eggs
    const some = [{ ingredientId: ING_EGG, quantity: null, unit: null }] as PantryItem[];
    expect(checkRecipeAvailability(recipe, 2, some).lines[1].status).toBe('missing');
  });

  it('puts the whole dish in the pantry in one tap, adding only what is short', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 100, unit: 'g' }]);
    await screen.findByText('Thiếu');
    const all = screen.getByRole('button', { name: 'Thêm vào tủ lạnh (2 người)' });
    const expectStocked = () => {
      expect(stock(fake, ING_BEEF)).toEqual([[300, 'g']]);
      expect(stock(fake, ING_EGG)).toEqual([[2, 'quả']]);
      expect(stock(fake, ING_SALT)).toEqual([[null, null]]);
    };
    fireEvent.press(all);
    expect(await screen.findByText('Đã thêm 3 nguyên liệu vào tủ lạnh.')).toBeTruthy();
    expectStocked();
    await screen.findByText('Đã có trong tủ (300 g)');
    fireEvent.press(screen.getByRole('button', { name: 'OK' }));
    expect(screen.queryByTestId('notice-modal')).toBeNull();
    fireEvent.press(all);
    expect(await screen.findByText('Tủ lạnh đã có đủ nguyên liệu của món này.')).toBeTruthy();
    expectStocked();
  });

  it('does not list an ingredient again when it is already on the shopping list', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);
    fireEvent.press(await screen.findByRole('button', { name: 'Thêm vào đi chợ (2 người)' }));
    await screen.findByText(/^Đã thêm \d món/);
    const before = fake.tables.shopping_list_items.length;
    fireEvent.press(screen.getByRole('button', { name: 'Thêm Trứng gà vào đi chợ' }));
    expect(await screen.findByText('Đã thêm')).toBeTruthy();
    await act(async () => { await new Promise((r) => setTimeout(r, 100)); });
    expect(fake.tables.shopping_list_items).toHaveLength(before);
  });

  it('adds everything missing from the warning, then starts cooking', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 100, unit: 'g' }]);
    await screen.findByText('Thiếu');
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    fireEvent.press(await screen.findByTestId('add-missing-pantry-btn'));
    await screen.findByTestId('cooking-mode');
    expect(stock(fake, ING_BEEF)).toEqual([[300, 'g']]);
    expect(stock(fake, ING_EGG)).toEqual([[2, 'quả']]);
  });

  it('stays on the recipe with a message when saving fails, and can be retried', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);
    const add = await screen.findByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' });
    const offline = () => fake.rpc.mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Network request failed' } });
    offline();
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    fireEvent.press(await screen.findByTestId('add-missing-pantry-btn'));
    expect(await screen.findByText(/Không kết nối được máy chủ/)).toBeTruthy();
    expect(screen.queryByTestId('cooking-mode')).toBeNull();
    fireEvent.press(add);
    expect(await screen.findByText('Đã có trong tủ (2 quả)')).toBeTruthy();
    expect(stock(fake, ING_EGG)).toEqual([[2, 'quả']]);
  });

  it('accepts ⅓ as the database rounds it', () => {
    const row = pantryRecipeDetail();
    const egg = (row.recipe_ingredients as Record<string, unknown>[])[1];
    const recipe = parseRecipeDetail({ ...row, recipe_ingredients: [{ ...egg, quantity: 1 / 3 }] });
    const stored = [{ ingredientId: ING_EGG, quantity: 0.3333, unit: 'quả' }] as PantryItem[];
    expect(checkRecipeAvailability(recipe, 2, stored).lines[0].status).toBe('available');
  });

  it('adds the recipe amount beside stock in a unit that does not convert', async () => {
    const fake = await open([{ ingredient_id: ING_EGG, quantity: 120, unit: 'g' }]);
    fireEvent.press(await screen.findByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' }));
    expect(await screen.findByText('Đã có trong tủ (2 quả)')).toBeTruthy();
    expect(stock(fake, ING_EGG)).toEqual([[120, 'g'], [2, 'quả']]);
  });

  it('cooks with a topped-up fraction and takes out exactly that, at changed servings', async () => {
    const fake = await open([], (f) => {
      const row = pantryRecipeDetail();
      const [, egg] = row.recipe_ingredients as Record<string, unknown>[];
      f.catalog.details['001-bo-ne'] = { ...row, default_servings: 3, recipe_ingredients: [egg] };
    });
    fireEvent.press(await screen.findByRole('button', { name: 'Tăng khẩu phần' })); // 4 people: 2⅔ quả
    fireEvent.press(await screen.findByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' }));
    await screen.findByText('Đã có trong tủ (2⅔ quả)');
    fake.tables.user_pantry[0].quantity = 2.6667; // as the database stores it
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    await screen.findByTestId('cooking-mode');
    fireEvent.press(screen.getByRole('button', { name: 'Hoàn thành' }));
    const modal = await screen.findByTestId('deduct-pantry-modal');
    expect(within(modal).getByLabelText('Số lượng trừ Trứng gà').props.value).toBe('2,67');
    fireEvent.press(screen.getByTestId('confirm-deduct-btn'));
    await screen.findByTestId('recipe-detail');
    expect(stock(fake, ING_EGG)).toEqual([]);
  });
});

// A spice is there or out, whatever the recipe needs; water and the like never count.
describe('spices in a recipe', () => {
  const ING_WATER = 'ing-water-4';
  const line = (sort_order: number, quantity: number | null, unit: string | null, ingredient: Record<string, unknown>) => ({
    sort_order, quantity, unit, quantity_basis: quantity === null ? 'to_taste' : 'book',
    preparation_note: null, quantity_note: null, is_optional: false, ingredient,
  });
  const openSpiced = async (seed: Seed = []) => {
    const fake = setup([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }, ...seed]);
    fake.catalog.details['001-bo-ne'] = {
      ...pantryRecipeDetail(),
      recipe_ingredients: [
        line(1, 300, 'g', { id: ING_BEEF, name: 'Thịt bò', pantry_group: 'meat_seafood' }),
        line(2, 1, 'thìa cà phê', { id: ING_SALT, name: 'Muối', pantry_group: 'spices' }),
        line(3, 2, 'lít', { id: ING_WATER, name: 'Nước', pantry_group: 'self_prepared' }),
      ],
    };
    fireEvent.press(await screen.findByRole('button', { name: /^Bò né\./ }));
    await screen.findByText('Tự chuẩn bị');
    return fake;
  };
  const salt = (fake: ReturnType<typeof setup>) => fake.tables.user_pantry.filter((p) => p.ingredient_id === ING_SALT);
  const shopping = (fake: ReturnType<typeof setup>) =>
    (fake.tables.shopping_list_items ?? []).map((i) => [i.label, i.quantity, i.unit]);

  it('is missing until put in the pantry, then always there, until sent to the shopping list', async () => {
    const fake = await openSpiced();
    await screen.findByText('Thiếu');
    expect(screen.queryByRole('button', { name: /Thêm Nước vào/ })).toBeNull();

    const runOut = async () => {
      fireEvent.press(screen.getByRole('button', { name: 'Thêm Muối vào tủ lạnh' }));
      await screen.findByText('Có sẵn');
      expect(salt(fake).map((p) => [p.quantity, p.unit])).toEqual([[null, null]]);
      fireEvent.press(screen.getByRole('button', { name: 'Thêm Muối vào đi chợ' }));
      await screen.findByText('Thiếu');
      expect(screen.getByText('Đã thêm')).toBeTruthy();
      expect(salt(fake)).toEqual([]);
      expect(shopping(fake)).toEqual([['Muối', null, null]]);
    };
    await runOut();
    // Running out again still works while the first one waits on the list.
    await runOut();
  });

  it('counts a spice with an old amount as there, and never deducts it', async () => {
    const fake = await openSpiced([{ ingredient_id: ING_SALT, quantity: 1, unit: 'g' }]);
    expect(await screen.findByText('Có sẵn')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    await screen.findByTestId('cooking-mode');
    fireEvent.press(screen.getByRole('button', { name: 'Hoàn thành' }));
    const modal = await screen.findByTestId('deduct-pantry-modal');
    expect(within(modal).getByText('Thịt bò')).toBeTruthy();
    expect(within(modal).queryByText('Muối')).toBeNull();
    fireEvent.press(screen.getByTestId('confirm-deduct-btn'));
    await screen.findByTestId('recipe-detail');
    expect(salt(fake)).toHaveLength(1);
  });

  it('leaves the pantry when the whole dish goes to the shopping list, measured stock stays', async () => {
    const fake = await openSpiced([{ ingredient_id: ING_SALT, quantity: null, unit: null }]);
    await screen.findByText('Có sẵn');
    fireEvent.press(screen.getByRole('button', { name: 'Thêm vào đi chợ (2 người)' }));
    expect(await screen.findByText('Đã thêm 2 món vào danh sách đi chợ. Không gồm món ghi “Tự chuẩn bị”. Đã bỏ 1 món “Có sẵn” khỏi tủ lạnh.')).toBeTruthy();
    expect(shopping(fake)).toEqual([['Thịt bò', 300, 'g'], ['Muối', null, null]]);
    expect(fake.tables.user_pantry.map((p) => [p.ingredient_id, p.quantity])).toEqual([[ING_BEEF, 500]]);
    await screen.findByText('Thiếu');
  });

  it('keeps the spice in the pantry when the shopping list cannot be saved', async () => {
    const fake = await openSpiced([{ ingredient_id: ING_SALT, quantity: null, unit: null }]);
    await screen.findByText('Có sẵn');
    fake.failNext('shopping_list_items', 'insert');
    fireEvent.press(screen.getByRole('button', { name: 'Thêm Muối vào đi chợ' }));
    expect(await screen.findByText('Không lưu được món vào danh sách.')).toBeTruthy();
    expect(salt(fake)).toHaveLength(1);
    expect(screen.getByText('Có sẵn')).toBeTruthy();
  });
});

// Fridge audit YC-INV-03/05/06: changing a unit converts, it never relabels.
describe('pantry editor unit conversion', () => {
  const openEditor = async (label: string) => {
    fireEvent.press(await screen.findByRole('button', { name: /^Chợ & Tủ/ }));
    fireEvent.press(await screen.findByTestId('segment-pantry'));
    fireEvent.press(await screen.findByRole('button', { name: label }));
    return screen.findByTestId('pantry-edit-modal');
  };

  it('converts 500 g to 0,5 kg when the unit changes, and saves the converted amount', async () => {
    const fake = setup([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);
    const modal = await openEditor('Thịt bò, 500 g');
    fireEvent.press(within(modal).getByRole('button', { name: 'kg' }));
    expect(within(modal).getByLabelText('Số lượng hiện có').props.value).toBe('0,5');
    expect(within(modal).getByTestId('pantry-conversion-note')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Lưu thay đổi' }));
    expect(await screen.findByText('½ kg')).toBeTruthy();
    expect(fake.tables.user_pantry[0]).toMatchObject({ quantity: 0.5, unit: 'kg' });
  });

  it('clears the amount instead of reinterpreting it when units cannot be converted', async () => {
    // A spoon (volume) to grams (mass) needs a density nobody verified.
    setup([{ ingredient_id: ING_BEEF, quantity: 2, unit: 'muỗng cà phê' }]);
    const modal = await openEditor('Thịt bò, 2 muỗng cà phê');
    fireEvent.press(within(modal).getByRole('button', { name: 'g' }));
    expect(within(modal).getByLabelText('Số lượng hiện có').props.value).toBe('');
    expect(within(modal).getByText(/Không quy đổi được muỗng cà phê sang g/)).toBeTruthy();
  });

  it('offers no gram choice for pieces when no factor is verified', async () => {
    setup([{ ingredient_id: ING_EGG, quantity: 6, unit: 'quả' }]);
    const modal = await openEditor('Trứng gà, 6 quả');
    expect(within(modal).queryByRole('button', { name: 'g' })).toBeNull();
  });

  it('uses a verified per-ingredient factor and says the result is approximate', async () => {
    const fake = createFakeSupabase(fakeSession({ id: USER }));
    fake.catalog.ingredients = CATALOG_INGREDIENTS;
    fake.tables.user_pantry = [
      { id: 'p-1', user_id: USER, ingredient_id: ING_EGG, quantity: 6, unit: 'quả', created_at: '2026-11-24T00:00:00Z', updated_at: '2026-11-24T00:00:00Z' },
    ];
    fake.tables.unit_conversions = [{ ingredient_id: ING_EGG, unit: 'quả', grams_per_unit: 50 }];
    render(<App rawEnv={ENV} createClient={() => fake.client} />);
    const modal = await openEditor('Trứng gà, 6 quả');
    await waitFor(() => expect(fake.rpc).toHaveBeenCalledWith('get_verified_unit_conversions', { p_ingredient_ids: [ING_EGG] }));
    fireEvent.press(within(modal).getByRole('button', { name: 'g' }));
    expect(within(modal).getByLabelText('Số lượng hiện có').props.value).toBe('300');
    expect(within(modal).getByText(/Đã quy đổi xấp xỉ/)).toBeTruthy();
  });
});

describe('recipe availability with units that cannot be compared', () => {
  it('says the stock cannot be compared instead of claiming it is enough', async () => {
    // The recipe needs 2 quả eggs; the pantry holds eggs measured in g.
    setup([{ ingredient_id: ING_EGG, quantity: 120, unit: 'g' }]);
    await screen.findByText('Bò né');
    fireEvent.press(screen.getByRole('button', { name: /^Bò né\./ }));
    await screen.findByTestId('recipe-detail');
    expect(await screen.findByText('Tủ có 120 g, chưa so được với quả')).toBeTruthy();
    expect(screen.queryByText('Đã có trong tủ (120 g)')).toBeNull();
  });
});
