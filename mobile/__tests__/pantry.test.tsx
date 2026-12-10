import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';

import App from '@/app/App';
import {
  asPantryGroup,
  checkRecipeAvailability,
  convertPantryQty,
  type PantryItem,
} from '@/features/pantry/pantryApi';

import { parseRecipeDetail } from '@/features/recipes/recipeApi';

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

function setup(pantrySeed: { ingredient_id: string; quantity: number; unit: string }[] = []) {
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
    seed: Parameters<typeof setup>[0],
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
    expect(screen.getByText('Đã thêm "Trứng gà" vào tủ lạnh.')).toBeTruthy();
    expect(stock(fake, ING_EGG)).toEqual([[2, 'quả']]);
    expect(screen.queryByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' })).toBeNull();
  });

  it('tops up only the shortfall, at the servings on screen and in the stock unit', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 0.1, unit: 'kg' }]);
    fireEvent.press(await screen.findByRole('button', { name: 'Tăng khẩu phần' })); // 3 people: 450 g
    fireEvent.press(await screen.findByRole('button', { name: 'Thêm Thịt bò vào tủ lạnh' }));
    await screen.findByText('Đã thêm "Thịt bò" vào tủ lạnh.');
    const [[quantity, unit]] = stock(fake, ING_BEEF);
    expect(quantity).toBeCloseTo(0.45);
    expect(unit).toBe('kg');
  });

  it('never counts a "vừa ăn" line as missing, but offers the shopping list, once', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }], withToTasteEgg);
    const add = await screen.findByRole('button', { name: 'Thêm Trứng gà vào đi chợ' });
    expect(screen.queryByText('Thiếu')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Thêm Trứng gà vào tủ lạnh' })).toBeNull();
    fireEvent.press(add);
    fireEvent.press(add);
    expect(await screen.findByText('Đã thêm "Trứng gà" vào danh sách đi chợ.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Thêm Trứng gà vào đi chợ, đã thêm' })).toBeDisabled();
    expect(fake.tables.shopping_list_items).toHaveLength(1);
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    await screen.findByTestId('cooking-mode');
  });

  it('says so when the ingredient is already on the shopping list', async () => {
    const fake = await open([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);
    fireEvent.press(await screen.findByRole('button', { name: 'Thêm vào đi chợ (2 người)' }));
    await screen.findByText(/^Đã thêm \d món/);
    const before = fake.tables.shopping_list_items.length;
    fireEvent.press(screen.getByRole('button', { name: 'Thêm Trứng gà vào đi chợ' }));
    expect(await screen.findByText('"Trứng gà" đã có trong danh sách đi chợ.')).toBeTruthy();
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

// Spices are assumed to be at home: never missing, left out of the bulk shopping export.
describe('spices in a recipe', () => {
  const line = (sort_order: number, quantity: number | null, unit: string | null, ingredient: Record<string, unknown>) => ({
    sort_order, quantity, unit, quantity_basis: quantity === null ? 'to_taste' : 'book',
    preparation_note: null, quantity_note: null, is_optional: false, ingredient,
  });
  const openSpiced = async () => {
    const fake = setup([{ ingredient_id: ING_BEEF, quantity: 500, unit: 'g' }]);
    fake.catalog.details['001-bo-ne'] = {
      ...pantryRecipeDetail(),
      recipe_ingredients: [
        line(1, 300, 'g', { id: ING_BEEF, name: 'Thịt bò', pantry_group: 'meat_seafood' }),
        line(2, 1, 'thìa cà phê', { id: ING_SALT, name: 'Muối', pantry_group: 'spices' }),
      ],
    };
    fireEvent.press(await screen.findByRole('button', { name: /^Bò né\./ }));
    await screen.findByText('Tự chuẩn bị');
    return fake;
  };

  it('does not warn about a missing spice before cooking', async () => {
    await openSpiced();
    expect(screen.queryByText('Thiếu')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Bắt đầu nấu' }));
    await screen.findByTestId('cooking-mode');
  });

  it('leaves spices out of the shopping list', async () => {
    const fake = await openSpiced();
    const labels = () => (fake.tables.shopping_list_items ?? []).map((i) => i.label);
    fireEvent.press(screen.getByRole('button', { name: 'Thêm vào đi chợ (2 người)' }));
    expect(await screen.findByText('Đã thêm 1 món vào danh sách đi chợ. Không gồm món ghi “Tự chuẩn bị”.')).toBeTruthy();
    expect(labels()).toEqual(['Thịt bò']);
    expect(screen.queryByRole('button', { name: 'Thêm Muối vào đi chợ' })).toBeNull();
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
    // Salt by the spoon (volume) to grams (mass) needs a density nobody verified.
    setup([{ ingredient_id: ING_SALT, quantity: 2, unit: 'muỗng cà phê' }]);
    const modal = await openEditor('Muối, 2 muỗng cà phê');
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
