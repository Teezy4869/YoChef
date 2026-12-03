import {
  classifyIngredientGroup,
  convertPantryQty,
} from '@/features/pantry/pantryApi';
import {
  convertQuantity,
  dimensionOf,
  standardChoicesFor,
} from '@/features/pantry/units';

describe('convertQuantity', () => {
  it('converts mass to mass and volume to volume exactly', () => {
    expect(convertQuantity(1.5, 'kg', 'g')).toEqual({ ok: true, value: 1500, approximate: false });
    expect(convertQuantity(250, 'g', 'kg')).toEqual({ ok: true, value: 0.25, approximate: false });
    expect(convertQuantity(2, 'lạng', 'g')).toEqual({ ok: true, value: 200, approximate: false });
    expect(convertQuantity(1, 'mg', 'kg')).toEqual({ ok: true, value: 0.000001, approximate: false });
    expect(convertQuantity(2, 'lít', 'ml')).toEqual({ ok: true, value: 2000, approximate: false });
    expect(convertQuantity(500, 'ml', 'l')).toEqual({ ok: true, value: 0.5, approximate: false });
  });

  it('marks spoon conversions as approximate (metric 5 ml / 15 ml)', () => {
    expect(convertQuantity(2, 'thìa canh', 'ml')).toEqual({ ok: true, value: 30, approximate: true });
    expect(convertQuantity(3, 'thìa cà phê', 'thìa canh')).toEqual({ ok: true, value: 1, approximate: true });
    expect(convertQuantity(1, 'muỗng canh', 'thìa canh')).toEqual({ ok: true, value: 1, approximate: true });
  });

  it('never converts between mass and volume without an ingredient factor', () => {
    expect(convertQuantity(1, 'thìa canh', 'g')).toEqual({ ok: false, reason: 'incompatible' });
    expect(convertQuantity(100, 'g', 'ml')).toEqual({ ok: false, reason: 'incompatible' });
  });

  it('uses a verified ingredient factor for volume -> mass, as an approximate result', () => {
    // e.g. an editor verified "1 ml sữa tươi = 1.03 g" (density) for this ingredient.
    expect(convertQuantity(1, 'thìa canh', 'g', { ml: 1.03 })).toEqual({ ok: true, value: 15.45, approximate: true });
    // A factor for the unit itself wins over density.
    expect(convertQuantity(2, 'thìa canh', 'g', { ml: 1.03, 'thìa canh': 18 })).toEqual({ ok: true, value: 36, approximate: true });
    expect(convertQuantity(36, 'g', 'thìa canh', { 'thìa canh': 18 })).toEqual({ ok: true, value: 2, approximate: true });
  });

  it('keeps count units as they are unless a factor is verified', () => {
    expect(convertQuantity(3, 'quả', 'quả')).toEqual({ ok: true, value: 3, approximate: false });
    expect(convertQuantity(3, 'quả', 'củ')).toEqual({ ok: false, reason: 'incompatible' });
    expect(convertQuantity(3, 'quả', 'g')).toEqual({ ok: false, reason: 'incompatible' });
    expect(convertQuantity(3, 'quả', 'g', { quả: 50 })).toEqual({ ok: true, value: 150, approximate: true });
    // "thìa" without a size is ambiguous (teaspoon or tablespoon): never guessed.
    expect(convertQuantity(1, 'thìa', 'ml')).toEqual({ ok: false, reason: 'incompatible' });
  });

  it('reports a NULL quantity as missing, never as 0', () => {
    expect(convertQuantity(null, 'g', 'kg')).toEqual({ ok: false, reason: 'missing_quantity' });
    expect(convertQuantity(undefined, 'g', 'kg')).toEqual({ ok: false, reason: 'missing_quantity' });
  });

  it('rejects invalid quantities and units', () => {
    for (const q of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(convertQuantity(q, 'g', 'kg')).toEqual({ ok: false, reason: 'invalid_quantity' });
    }
    expect(convertQuantity(1, '', 'kg')).toEqual({ ok: false, reason: 'missing_unit' });
    expect(convertQuantity(1, 'g', '   ')).toEqual({ ok: false, reason: 'missing_unit' });
    expect(convertQuantity(1, 'g', null)).toEqual({ ok: false, reason: 'missing_unit' });
    expect(convertQuantity(1, 'g', 'xyz')).toEqual({ ok: false, reason: 'incompatible' });
  });

  it('ignores case, spaces and Unicode form (NFD keyboards)', () => {
    expect(convertQuantity(1, ' KG ', 'g')).toEqual({ ok: true, value: 1000, approximate: false });
    expect(convertQuantity(1, 'lít'.normalize('NFD'), 'ml')).toEqual({ ok: true, value: 1000, approximate: false });
  });

  it('ignores a non-positive or non-finite factor', () => {
    expect(convertQuantity(1, 'quả', 'g', { quả: 0 })).toEqual({ ok: false, reason: 'incompatible' });
    expect(convertQuantity(1, 'quả', 'g', { quả: Number.NaN })).toEqual({ ok: false, reason: 'incompatible' });
  });

  it('offers standard choices only for mass and volume units', () => {
    expect(dimensionOf('kg')).toBe('mass');
    expect(dimensionOf('thìa canh')).toBe('volume');
    expect(dimensionOf('quả')).toBeNull();
    expect(standardChoicesFor('lạng')).toEqual(['g', 'kg']);
    expect(standardChoicesFor('ml')).toEqual(['ml', 'lít']);
    expect(standardChoicesFor('quả')).toEqual([]);
  });

  it('convertPantryQty keeps the old number-or-null contract (standard units only)', () => {
    expect(convertPantryQty(1.5, 'kg', 'g')).toBe(1500);
    expect(convertPantryQty(100, 'g', 'quả')).toBeNull();
    expect(convertPantryQty(0, 'g', 'g')).toBeNull();
  });
});

describe('classifyIngredientGroup', () => {
  // Real catalog names that the substring classifier put in the wrong group.
  it.each([
    ['Nước', 'dry_other'],
    ['Nước dùng gà', 'dry_other'],
    ['Bơ', 'dry_other'],
    ['Sữa tươi', 'dry_other'],
    ['Bột mì', 'dry_other'],
    ['Bột năng', 'dry_other'],
    ['Mộc nhĩ', 'vegetables'],
    ['Tôm tươi', 'meat_seafood'],
    ['Mực tươi', 'meat_seafood'],
    ['Thịt nạc giăm', 'meat_seafood'],
    ['Giăm bông', 'meat_seafood'],
    ['Bắp bò', 'meat_seafood'],
    ['Bầu dục lợn', 'meat_seafood'],
    ['Cá trôi', 'meat_seafood'],
    ['Đậu que', 'vegetables'],
    ['Bắp cải', 'vegetables'],
    ['Bầu', 'vegetables'],
    ['Cà chua bi', 'vegetables'],
    ['Bột ngọt', 'spices'],
    ['Ớt bột', 'spices'],
    ['Dầu ăn', 'spices'],
    ['Đậu phụ', 'dry_other'],
    ['Thịt bò thăn', 'meat_seafood'],
    ['Nước mắm', 'spices'],
    ['Bún khô', 'dry_other'],
  ])('%s -> %s', (name, group) => {
    expect(classifyIngredientGroup(name)).toBe(group);
  });

  it('matches whole leading words only, with any case or Unicode form', () => {
    expect(classifyIngredientGroup('  THỊT  LỢN  ')).toBe('meat_seafood');
    expect(classifyIngredientGroup('Cá chép'.normalize('NFD'))).toBe('meat_seafood');
    expect(classifyIngredientGroup('Chanh quả')).toBe('vegetables'); // not "chả"
  });
});
