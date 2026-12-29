// Vocabulary of the wardrobe: categories, record fields, fit questions, measurement templates.

// group decides which questionnaire, measurements and outfit slot a category uses.
export const CATEGORIES = [
  ['T-shirts', 'top', 'tee'], ['Button-down shirts', 'top', 'shirt'], ['Dress shirts', 'top', 'shirt'],
  ['Polo shirts', 'top', 'polo'], ['Sweaters', 'top', 'sweater'], ['Hoodies', 'top', 'hoodie'], ['Zip-ups', 'top', 'zip'],
  ['Jeans', 'bottom', 'trousers'], ['Chinos', 'bottom', 'trousers'], ['Dress pants', 'bottom', 'trousers'], ['Shorts', 'bottom', 'shorts'],
  ['Athletic clothing', 'top', 'tee'], ['Jackets', 'outer', 'jacket'], ['Coats', 'outer', 'coat'], ['Blazers', 'outer', 'blazer'],
  ['Shoes', 'shoes', 'shoe'], ['Accessories', 'accessory', 'belt'], ['Other', 'accessory', 'tee'],
].map(([name, group, shape]) => ({ name, group, shape }));

export const GROUPS = { top: 'Tops', bottom: 'Trousers and shorts', outer: 'Jackets and coats', shoes: 'Shoes', accessory: 'Accessories' };
export const GROUP_ONE = { top: 'Top', bottom: 'Bottom', outer: 'Layer', shoes: 'Shoes', accessory: 'Accessory' };
export const GROUP_SHAPE = { top: 'tee', bottom: 'trousers', outer: 'jacket', shoes: 'shoe', accessory: 'belt' };

export const COLORS = {
  White: '#fbfaf6', Ivory: '#f1e8d3', Cream: '#eaddbf', Beige: '#d6c3a0', Tan: '#bf9b6b', Khaki: '#b0a077', Camel: '#b78345',
  Brown: '#6d4a32', Burgundy: '#6a2433', Red: '#a8322d', Pink: '#dba6a6', Orange: '#c96f33', Yellow: '#d9b44a',
  Olive: '#66694a', Green: '#3f6148', Teal: '#33676a', 'Light blue': '#a9c0d3', Blue: '#3f649b', Navy: '#25304a', Purple: '#5f4a75',
  'Light grey': '#c9c7c1', Grey: '#8c8a85', Charcoal: '#45444a', Black: '#232225', Denim: '#4a6384', Multicolor: '#a99a86',
};
const PATTERNS = ['Solid', 'Striped', 'Plaid', 'Checked', 'Graphic', 'Floral', 'Textured', 'Herringbone', 'Colour block', 'Printed'];
export const SEASONS = ['All-season', 'Spring', 'Summer', 'Autumn', 'Winter'];
export const STYLES = ['Casual', 'Smart casual', 'Business', 'Formal', 'Athletic', 'Streetwear', 'Lounge'];
export const OCCASIONS = ['Everyday', 'Going out', 'Dates', 'Shabbat', 'Formal events', 'Work', 'Travel', 'Vacations', 'Athletic activities'];
export const FITS = ['Slim fit', 'Tailored fit', 'Athletic fit', 'Regular fit', 'Relaxed fit', 'Oversized', 'Skinny', 'Straight', 'Tapered'];
export const CONDITIONS = ['New', 'Excellent', 'Good', 'Worn', 'Damaged'];
export const ALPHA = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const WEAR = ['Most days', 'Weekly', 'A few times a month', 'Occasionally', 'Rarely', 'Never'];
const FEEL = ['Snug', 'True to size', 'Roomy'];

// type: text | number | date | url | select | combo (free text with suggestions) | multi | area
export const SECTIONS = [
  { id: 'identity', title: 'Identification', fields: [
    { k: 'name', label: 'Item name', type: 'text', wide: true, ph: 'e.g. Blue Oxford shirt' },
    { k: 'brand', label: 'Brand', type: 'combo', from: 'brands' },
    { k: 'manufacturer', label: 'Manufacturer, if different', type: 'text' },
    { k: 'model', label: 'Product name or model', type: 'text' },
    { k: 'sku', label: 'Product number or SKU', type: 'text' },
    { k: 'url', label: 'Product link', type: 'url', wide: true },
    { k: 'retailer', label: 'Bought from', type: 'combo', from: 'retailers' },
    { k: 'purchased', label: 'Date purchased', type: 'date' },
    { k: 'price', label: 'Purchase price', type: 'number' },
    { k: 'value', label: 'Current value', type: 'number' },
  ] },
  { id: 'details', title: 'Clothing details', fields: [
    { k: 'category', label: 'Category', type: 'category' },
    { k: 'subcategory', label: 'Subcategory', type: 'text', ph: 'e.g. Oxford, henley, chelsea boot' },
    { k: 'color', label: 'Color', type: 'color' },
    { k: 'colors2', label: 'Secondary colors', type: 'multi', opts: Object.keys(COLORS) },
    { k: 'pattern', label: 'Pattern', type: 'combo', opts: PATTERNS },
    { k: 'material', label: 'Material', type: 'text', ph: 'e.g. 98% cotton, 2% elastane' },
    { k: 'season', label: 'Season', type: 'multi', opts: SEASONS },
    { k: 'style', label: 'Style', type: 'multi', opts: STYLES },
    { k: 'occasions', label: 'Occasions', type: 'multi', opts: OCCASIONS },
    { k: 'madeIn', label: 'Country of manufacture', type: 'text' },
  ] },
  { id: 'sizing', title: 'Sizing and cut', fields: [
    { k: 'size', label: 'Labeled size', type: 'combo', opts: ALPHA },
    { k: 'sizeNum', label: 'Numerical size', type: 'text', ph: 'e.g. 32×30, 15.5/33, 10.5' },
    { k: 'sizeSystem', label: 'Sizing system', type: 'text', ph: 'e.g. EU, UK, brand-specific' },
    { k: 'fit', label: 'Fit or cut', type: 'combo', opts: FITS },
    { k: 'sleeve', label: 'Sleeve length', type: 'select', opts: ['Sleeveless', 'Short', 'Three-quarter', 'Long'], groups: ['top', 'outer'] },
    { k: 'length', label: 'Garment length', type: 'select', opts: ['Cropped', 'Regular', 'Long', 'Extra long'] },
    { k: 'shoulderFit', label: 'Shoulder cut', type: 'select', opts: FEEL, groups: ['top', 'outer'] },
    { k: 'chestFit', label: 'Chest cut', type: 'select', opts: FEEL, groups: ['top', 'outer'] },
    { k: 'waistFit', label: 'Waist cut', type: 'select', opts: FEEL, groups: ['top', 'outer', 'bottom'] },
    { k: 'fitNotes', label: 'Other fit details', type: 'text', wide: true },
  ] },
  { id: 'personal', title: 'Personal', fields: [
    { k: 'condition', label: 'Condition', type: 'select', opts: CONDITIONS },
    { k: 'frequency', label: 'How often I wear it', type: 'select', opts: WEAR },
    { k: 'comments', label: 'Comments', type: 'area', wide: true },
  ] },
];
export const FIELDS = Object.fromEntries(SECTIONS.flatMap(s => s.fields.map(f => [f.k, f])));

// Fit questions. Each scale runs from "too small" to "too big" so answers can be compared.
const T = ['Too tight', 'Just right', 'Too loose'], N = ['Too narrow', 'Just right', 'Too wide'], S = ['Too short', 'Just right', 'Too long'];
export const QUESTIONS = {
  top: [['overall', 'Overall fit', T], ['shoulders', 'Shoulders', N], ['length', 'Length', S], ['arms', 'Arms and sleeves', T], ['chest', 'Chest', T], ['waist', 'Waist', T]],
  bottom: [['overall', 'Overall fit', T], ['waist', 'Waist', T], ['length', 'Length', S], ['thighs', 'Thighs', T], ['seat', 'Seat', T], ['leg', 'Leg opening', N]],
  outer: [['overall', 'Overall fit', T], ['shoulders', 'Shoulders', N], ['chest', 'Chest', T], ['sleeves', 'Sleeves', S], ['length', 'Length', S], ['layering', 'Room for layering', ['Not enough', 'Just right', 'Too much']]],
  shoes: [['overall', 'Overall fit', T], ['length', 'Length', S], ['width', 'Width', N], ['heel', 'Heel hold', T]],
  accessory: [['overall', 'Overall fit', ['Too small', 'Just right', 'Too big']]],
};
export const DIM_LABEL = Object.fromEntries(Object.values(QUESTIONS).flat().map(([k, l]) => [k, l]));
export const PREFER = ['Fitted', 'Regular', 'Oversized'];

// Garment measurements by template. how = how to lay the tape.
export const MEASURES = {
  shoulder: ['Shoulder width', 'Seam to seam across the back, garment buttoned and flat.'],
  chest: ['Chest, pit to pit', 'Straight across, one inch below the armholes.'],
  waistWidth: ['Waist width', 'Straight across at the narrowest point, garment flat.'],
  sleeve: ['Sleeve length', 'Shoulder seam to the end of the cuff.'],
  bicep: ['Sleeve width at the arm', 'Across the sleeve, one inch below the armhole.'],
  length: ['Total length', 'Highest point of the shoulder down to the hem.'],
  waistCirc: ['Waist circumference', 'Across the closed waistband, then doubled.'],
  inseam: ['Inseam', 'Crotch seam down to the hem.'],
  outseam: ['Outseam', 'Top of the waistband down to the hem.'],
  thigh: ['Thigh width', 'Across the leg, one inch below the crotch seam.'],
  legOpening: ['Leg opening', 'Straight across the hem.'],
  insole: ['Insole length', 'Heel to toe inside the shoe.'],
  width: ['Width', 'Across the widest point.'],
};
export const TEMPLATES = {
  top: ['shoulder', 'chest', 'waistWidth', 'sleeve', 'bicep', 'length'],
  bottom: ['waistCirc', 'inseam', 'outseam', 'thigh', 'legOpening', 'waistWidth'],
  outer: ['shoulder', 'chest', 'waistWidth', 'sleeve', 'length'],
  shoes: ['insole', 'width'],
  accessory: ['length', 'width'],
};
export const MSRC = { verified: 'Verified', user: 'Entered by me', ai: 'AI estimate' };

// Standing fit preferences per clothing group. These never carry over between groups.
export const PREFS = {
  top: [['arms', 'Arms', ['Tight and fitted', 'Normal', 'Loose']], ['shoulders', 'Shoulders', ['Narrow', 'Normal', 'Wide, with room']],
    ['chest', 'Chest', ['Fitted', 'Regular', 'Loose']], ['waist', 'Waist', ['Fitted', 'Regular', 'Loose']]],
  bottom: [['waist', 'Waist', ['Snug', 'Regular', 'Relaxed']], ['thighs', 'Thighs', ['Slim', 'Regular', 'Roomy']],
    ['leg', 'Leg opening', ['Tapered', 'Straight', 'Wide']], ['length', 'Length', ['No break', 'Slight break', 'Full break']]],
  outer: [['shoulders', 'Shoulders', ['Structured, close', 'Normal', 'Roomy']], ['chest', 'Chest', ['Fitted', 'Regular', 'Loose']],
    ['length', 'Length', ['Short', 'Regular', 'Long']], ['layering', 'Layering', ['Shirt only', 'Light knit', 'Heavy knit']]],
};

export const PHOTO_KINDS = { front: 'Front', back: 'Back', label: 'Label', extra: 'Detail', tape: 'Measuring tape' };
export const APPEARANCE = {
  haircut: { title: 'Haircuts', one: 'haircut', fields: [['title', 'Cut or style'], ['place', 'Barber or salon'], ['request', 'What I asked for'], ['cost', 'Cost']], rate: true },
  beard: { title: 'Beard', one: 'beard entry', fields: [['title', 'Trim, shape or growth stage'], ['guard', 'Guard or length'], ['products', 'Products used']], rate: true },
  skincare: { title: 'Skincare', one: 'product', fields: [['title', 'Product'], ['brand', 'Brand'], ['step', 'Step', ['Cleanser', 'Toner', 'Serum', 'Moisturizer', 'Sunscreen', 'Treatment', 'Other']], ['when', 'When', ['Morning', 'Evening', 'Both', 'Weekly']]], rate: true, status: true },
  fragrance: { title: 'Fragrances', one: 'fragrance', fields: [['title', 'Fragrance'], ['brand', 'House'], ['notesScent', 'Scent notes'], ['when', 'Season or occasion']], rate: true, status: true },
  note: { title: 'Notes', one: 'note', fields: [['title', 'Title']] },
};
export const WISH_STATUS = ['Considering', 'Waiting for a sale', 'Ordered', 'Purchased', 'Returned', 'Passed'];
