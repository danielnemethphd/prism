/**
 * Which shopping category an ingredient line belongs to, from the words in it
 * (custom, see src/custom/mealplan/README.md). The first rule that matches
 * wins, so "chicken stock" is checked before "chicken". Unknown goes in Other.
 */
const RULES: [category: string, words: string][] = [
  ['housewares', 'detergent|dishwasher|dish soap|hand soap|soap|cleaning|cleaner|bleach|sponges?|paper towels?|toilet paper|tissues|napkins|(?:trash|garbage|bin|sandwich|freezer) bags?|foil|plastic wrap|parchment|laundry|batteries|light bulbs?|shampoo|toothpaste'],
  ['frozen', 'frozen|ice cream|waffles?|bao buns?'],
  ['pantry', 'stock|broth|bouillon|sauce|passata|salsa|cans?|canned|tins?|tinned|jars?|dried|powder|powdered|ground (?:cumin|cinnamon|ginger|coriander|nutmeg|cloves|cardamom|pepper|black pepper|allspice|turmeric)|peanut butter|almond butter|coconut milk|dressing|vinegar|oil|breadcrumbs|black pepper|white pepper|pepper flakes|peppercorns?|salt'],
  ['bakery', 'bread|loaf|buns?|rolls?|bagels?|muffins?|baguettes?|croissants?|pitas?|naan|brioche|tortillas?'],
  ['meat', 'chicken|beef|pork|lamb|turkey|ham|bacon|sausages?|mince|steaks?|pepperoni|prosciutto|chorizo|salmon|tuna|cod|shrimp|prawns?|fish|fillets?'],
  ['dairy', 'milk|buttermilk|butter|cheese|cheddar|mozzarella|parmesan|feta|ricotta|mascarpone|gruyere|gruyère|cream|half and half|yogurt|yoghurt|creme fraiche|crème fraîche|eggs?|yolks?'],
  ['pantry', 'rice|pasta|spaghetti|lasagne|lasagna|noodles?|gnocchi|flour|dough|sugar|syrup|honey|yeast|baking soda|cornstarch|cornflour|oats|beans|lentils|chickpeas|nuts?|almonds|walnuts|pecans|chocolate|cocoa|vanilla|mayonnaise|mustard|ketchup|jam|cereal|crackers|cinnamon|cumin|paprika|oregano|nutmeg|pancake mix|seeds|raisins|capers|olives'],
  ['produce', 'apples?|bananas?|lemons?|limes?|oranges?|peach(?:es)?|pears?|grapes?|mango(?:es)?|cherr(?:y|ies)|berries|strawberries|blueberries|raspberries|avocados?|tomato(?:es)?|potato(?:es)?|onions?|shallots?|scallions?|garlic|ginger|carrots?|celery|cucumbers?|peppers?|chil(?:i|is|li|lies|es)|zucchini|courgettes?|aubergines?|eggplants?|broccoli|cauliflower|cabbage|kale|spinach|lettuce|salad|arugula|rocket|asparagus|mushrooms?|corn|peas|squash|leeks?|beets?|radish(?:es)?|basil|parsley|cilantro|coriander|mint|dill|thyme|rosemary|sage|chives|herbs|fruit|vegetables|veggies'],
];
const MATCHERS = RULES.map(([category, words]) => [category, new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, 'iu')] as const);

export function guessCategory(ingredient: string): string {
  const text = ingredient.replace(/-/g, ' ');
  return MATCHERS.find(([, re]) => re.test(text))?.[0] ?? 'other';
}
