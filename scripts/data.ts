// Demo catalogue for GreenBasket. Images are served by the website from /products/<file>.webp
// (transparent cut-outs from TheMealDB's free ingredient images, converted to WebP).

export const STORES = [
  { key: "shobuj", name: "Shobuj Haat", area: "Dhanmondi", address: "House 21, Road 7, Dhanmondi, Dhaka 1205", phone: "01711-204580", description: "Farm-fresh fruit and vegetables, picked up from growers in Savar and Narsingdi every dawn.", tint: "#DDF3DC", manager: { name: "Rafiq Hasan", email: "manager@greenbasket.demo" } },
  { key: "meghna", name: "Meghna Dairy & Fish", area: "Gulshan", address: "Plot 9, Gulshan Avenue, Gulshan 1, Dhaka 1212", phone: "01819-552310", description: "Chilled dairy, eggs, poultry and the day's catch, kept cold from the cooler to your door.", tint: "#DCEBFA", manager: { name: "Nusrat Jahan", email: "nusrat@greenbasket.demo" } },
  { key: "pantry", name: "Pantry Lane", area: "Mirpur", address: "Section 10, Block C, Mirpur, Dhaka 1216", phone: "01913-778402", description: "Rice, dal, oil and oven-fresh bread: the everyday staples of a Dhaka kitchen.", tint: "#F7E7C6", manager: { name: "Tanvir Ahmed", email: "tanvir@greenbasket.demo" } },
  { key: "masala", name: "Masala Bazaar", area: "Uttara", address: "Sector 7, Road 12, Uttara, Dhaka 1230", phone: "01611-340927", description: "Whole spices, fresh herbs, dates and dry fruits, weighed and sealed the day you order.", tint: "#E8E0FA", manager: { name: "Farzana Akter", email: "farzana@greenbasket.demo" } },
] as const;

type StoreKey = (typeof STORES)[number]["key"];

export interface SeedProduct {
  name: string;
  img: string;
  category: string;
  unit: string;
  price: number;
  discountPrice?: number;
  stock: number;
  store: StoreKey;
  description: string;
}

export const PRODUCTS: SeedProduct[] = [
  // Fresh fruits · Shobuj Haat
  { name: "Fuji Apples", img: "apples", category: "fruits", unit: "1 kg", price: 380, discountPrice: 340, stock: 45, store: "shobuj", description: "Crisp, sweet Fuji apples with a honeyed crunch. Great for tiffin boxes, salads and an evening snack. Keep them in the fridge and they stay crisp for up to two weeks." },
  { name: "Sagor Bananas", img: "bananas", category: "fruits", unit: "1 dozen", price: 120, stock: 60, store: "shobuj", description: "Naturally ripened Sagor bananas: soft, fragrant and sweet. Perfect for breakfast, smoothies and quick energy before a workout." },
  { name: "Himsagar Mangoes", img: "mangoes", category: "fruits", unit: "1 kg", price: 220, discountPrice: 180, stock: 30, store: "shobuj", description: "Fibre-free Himsagar mangoes from Rajshahi with deep yellow flesh and a rich aroma. Usually 3–4 mangoes per kg." },
  { name: "Malta Oranges", img: "oranges", category: "fruits", unit: "1 kg", price: 260, stock: 25, store: "shobuj", description: "Juicy, seedless malta full of vitamin C. Peel and eat, or squeeze about 4 glasses of fresh juice from a kilo." },
  { name: "Strawberries", img: "strawberries", category: "fruits", unit: "250 g box", price: 350, discountPrice: 299, stock: 8, store: "shobuj", description: "Bright red winter strawberries from Rajshahi in a protective box. Rinse just before eating and keep refrigerated." },
  { name: "Kagoji Lemons", img: "lemons", category: "fruits", unit: "4 pcs", price: 40, stock: 80, store: "shobuj", description: "Thin-skinned, extra juicy kagoji lebu for shorbot, dal and salads." },
  { name: "Pomegranate (Anar)", img: "pomegranate", category: "fruits", unit: "1 kg", price: 480, stock: 0, store: "shobuj", description: "Ruby-red pomegranates with sweet, juicy seeds. Usually 2–3 fruits per kg." },
  { name: "Green Limes", img: "lime", category: "fruits", unit: "6 pcs", price: 50, stock: 55, store: "shobuj", description: "Zesty green limes for juice, marinades and a squeeze over fuchka." },
  { name: "Hass Avocado", img: "avocado", category: "fruits", unit: "2 pcs", price: 420, discountPrice: 380, stock: 10, store: "shobuj", description: "Creamy Hass avocados, ready to eat in 1–2 days. Mash on toast or toss into salads." },
  { name: "Green Pears", img: "pears", category: "fruits", unit: "1 kg", price: 340, stock: 18, store: "shobuj", description: "Sweet, buttery pears. Let them soften at room temperature, then refrigerate." },
  { name: "Grapefruit", img: "grapefruit", category: "fruits", unit: "2 pcs", price: 260, stock: 12, store: "shobuj", description: "Pink-fleshed grapefruit with a sweet-tart taste. Lovely with a pinch of salt and chilli." },
  // Vegetables · Shobuj Haat
  { name: "Red Tomatoes", img: "tomatoes", category: "vegetables", unit: "1 kg", price: 80, discountPrice: 65, stock: 70, store: "shobuj", description: "Firm, ripe tomatoes for curries, salads and chutney. About 8–10 medium tomatoes per kg." },
  { name: "Diamond Potatoes", img: "potatoes", category: "vegetables", unit: "1 kg", price: 55, stock: 150, store: "shobuj", description: "All-purpose Diamond potatoes for bhaji, bharta, fries and aloo dum. Store in a cool, dark place." },
  { name: "Deshi Onions", img: "onions", category: "vegetables", unit: "1 kg", price: 110, discountPrice: 95, stock: 120, store: "shobuj", description: "Pungent local onions, the base of almost every Bangladeshi curry. A family of four uses about 2–3 kg a week." },
  { name: "Deshi Garlic", img: "garlic", category: "vegetables", unit: "250 g", price: 70, stock: 50, store: "shobuj", description: "Small-clove local garlic with a strong flavour. Keeps for weeks in a dry basket." },
  { name: "Carrots", img: "carrots", category: "vegetables", unit: "1 kg", price: 90, stock: 40, store: "shobuj", description: "Sweet, crunchy winter carrots for salads, gajar halwa and stir-fries." },
  { name: "Broccoli", img: "broccoli", category: "vegetables", unit: "1 pc (~400 g)", price: 120, discountPrice: 99, stock: 6, store: "shobuj", description: "Tight green broccoli heads. Steam for 4 minutes or stir-fry with garlic." },
  { name: "Palong Shak (Spinach)", img: "spinach", category: "vegetables", unit: "1 bunch", price: 30, stock: 35, store: "shobuj", description: "Tender spinach leaves, washed and bunched. Lovely as shak bhaji or cooked into dal." },
  { name: "Cucumber", img: "cucumber", category: "vegetables", unit: "500 g", price: 45, stock: 40, store: "shobuj", description: "Cool, crunchy cucumbers for salad and raita." },
  { name: "Green Chillies", img: "green-chillies", category: "vegetables", unit: "250 g", price: 40, stock: 60, store: "shobuj", description: "Hot green chillies. A handful goes a long way, and the extra freezes well." },
  { name: "Fresh Ginger", img: "ginger", category: "vegetables", unit: "250 g", price: 75, stock: 0, store: "shobuj", description: "Aromatic ginger root for curries, tea and marinades." },
  { name: "Begun (Eggplant)", img: "eggplant", category: "vegetables", unit: "1 kg", price: 80, stock: 30, store: "shobuj", description: "Glossy eggplants for begun bhaja, bharta and curry." },
  { name: "Sweet Pumpkin", img: "pumpkin", category: "vegetables", unit: "1 kg", price: 60, stock: 25, store: "shobuj", description: "Bright orange misti kumra, sliced to order. Great for bhaji and soups." },
  { name: "Red Bell Pepper", img: "red-pepper", category: "vegetables", unit: "500 g", price: 240, stock: 14, store: "shobuj", description: "Sweet, thick-walled capsicum for pasta, pizza and stir-fries." },
  { name: "Button Mushrooms", img: "mushrooms", category: "vegetables", unit: "200 g", price: 160, discountPrice: 140, stock: 9, store: "shobuj", description: "Fresh button mushrooms grown in Savar. Cook within two days of delivery." },
  { name: "Green Cabbage", img: "cabbage", category: "vegetables", unit: "1 pc (~1 kg)", price: 50, stock: 28, store: "shobuj", description: "Tight, crunchy winter cabbage for bhaji, coleslaw and noodles." },
  { name: "Beetroot", img: "beetroot", category: "vegetables", unit: "500 g", price: 70, stock: 20, store: "shobuj", description: "Earthy, sweet beetroot for salads, juice and halwa." },
  { name: "Green Peas (Motorshuti)", img: "peas", category: "vegetables", unit: "500 g", price: 90, discountPrice: 75, stock: 26, store: "shobuj", description: "Freshly shelled winter peas for polao, ghugni and curries." },
  // Dairy & eggs · Meghna Dairy & Fish
  { name: "Fresh Milk (Pasteurized)", img: "milk", category: "dairy-eggs", unit: "1 L", price: 100, discountPrice: 90, stock: 50, store: "meghna", description: "Pasteurized full-cream cow's milk, delivered chilled. Boil before use, refrigerate and finish within 2 days." },
  { name: "Farm Eggs (Brown)", img: "eggs", category: "dairy-eggs", unit: "12 pcs", price: 165, discountPrice: 150, stock: 80, store: "meghna", description: "A dozen brown farm eggs, sorted and packed in a protective tray." },
  { name: "Duck Eggs (Hasher Dim)", img: "egg", category: "dairy-eggs", unit: "4 pcs", price: 90, stock: 24, store: "meghna", description: "Rich, large duck eggs, a winter favourite for bhuna and curry." },
  { name: "Mishti Doi", img: "mishti-doi", category: "dairy-eggs", unit: "500 g pot", price: 220, discountPrice: 190, stock: 9, store: "meghna", description: "Bogura-style sweet yogurt set in a traditional clay pot. GreenBasket own label." },
  { name: "Cheese Wedge", img: "cheese", category: "dairy-eggs", unit: "250 g", price: 560, stock: 12, store: "meghna", description: "Mild, creamy semi-hard cheese. Slice for sandwiches or melt over pasta." },
  { name: "Fresh Mozzarella", img: "mozzarella-balls", category: "dairy-eggs", unit: "200 g", price: 480, stock: 7, store: "meghna", description: "Soft mozzarella pearls for pizza and caprese salad. Keep in brine and refrigerate." },
  // Meat & fish · Meghna Dairy & Fish
  { name: "Chicken Thighs", img: "chicken-thighs", category: "meat-fish", unit: "1 kg", price: 420, stock: 30, store: "meghna", description: "Juicy skinless broiler thighs, cleaned and chilled. Ideal for roast, curry and grill." },
  { name: "Beef (Bone-in, Curry Cut)", img: "beef", category: "meat-fish", unit: "1 kg", price: 780, discountPrice: 750, stock: 20, store: "meghna", description: "Fresh deshi beef, curry cut with some bone for flavour. Slow-cook for kala bhuna." },
  { name: "Beef Keema (Mince)", img: "beef-mince", category: "meat-fish", unit: "500 g", price: 420, stock: 14, store: "meghna", description: "Freshly minced lean beef for keema, kebabs and samosa filling." },
  { name: "Mutton (Khashi)", img: "mutton", category: "meat-fish", unit: "1 kg", price: 1150, stock: 10, store: "meghna", description: "Bone-in khashi mutton, curry cut. Slow-cook for tender rezala or kacchi." },
  { name: "Mutton Shanks (Nalli)", img: "lamb-shanks", category: "meat-fish", unit: "1 kg", price: 1050, stock: 6, store: "meghna", description: "Meaty shanks with marrow, perfect for nihari and paya." },
  { name: "Salmon Fillet", img: "salmon", category: "meat-fish", unit: "500 g", price: 1250, discountPrice: 1100, stock: 7, store: "meghna", description: "Imported salmon fillet, skin-on, frozen at sea." },
  { name: "Golda Prawns", img: "prawns", category: "meat-fish", unit: "500 g", price: 750, stock: 0, store: "meghna", description: "Cleaned golda chingri. Ideal for malai curry." },
  { name: "Bagda Shrimp", img: "shrimp", category: "meat-fish", unit: "500 g", price: 680, discountPrice: 620, stock: 15, store: "meghna", description: "Whole tiger shrimp from Khulna, head-on. Fry with onion or cook with lau." },
  { name: "Bhetki (Sea Bass)", img: "sea-bass", category: "meat-fish", unit: "1 kg", price: 850, stock: 9, store: "meghna", description: "Firm white bhetki, cleaned and cut into steaks. Great for fish fry and paturi." },
  { name: "Ranga Koral (Red Snapper)", img: "red-snapper", category: "meat-fish", unit: "1 kg", price: 780, stock: 11, store: "meghna", description: "Sweet, flaky red snapper from the Bay of Bengal, cleaned and scaled." },
  { name: "Mackerel (Bangra)", img: "mackerel", category: "meat-fish", unit: "500 g", price: 300, stock: 18, store: "meghna", description: "Oily, omega-3-rich mackerel. Grill or cook as a spicy jhol." },
  { name: "Sardines (Kholisha)", img: "sardines", category: "meat-fish", unit: "500 g", price: 260, stock: 20, store: "meghna", description: "Small fresh sardines, scaled and gutted. Fry crispy or cook with tomato." },
  // Bakery · Pantry Lane
  { name: "Sandwich Bread", img: "bread", category: "bakery", unit: "400 g loaf", price: 85, stock: 40, store: "pantry", description: "Soft white sliced loaf, baked every morning. Best within 3 days." },
  { name: "French Baguette", img: "baguette", category: "bakery", unit: "1 pc", price: 120, stock: 12, store: "pantry", description: "Crusty baguette with an airy crumb. Warm it in the oven for 5 minutes." },
  { name: "Butter Naan", img: "naan", category: "bakery", unit: "4 pcs", price: 140, stock: 20, store: "pantry", description: "Soft tandoor-style naan brushed with butter. Heat on a tawa and serve." },
  { name: "Milk Buns", img: "bun", category: "bakery", unit: "4 pcs", price: 100, discountPrice: 85, stock: 25, store: "pantry", description: "Pillowy sweet milk buns for burgers, sandwiches or with tea." },
  { name: "Dinner Rolls", img: "bread-rolls", category: "bakery", unit: "6 pcs", price: 150, stock: 16, store: "pantry", description: "Pull-apart soft rolls, lovely with soup or stew." },
  { name: "Ciabatta", img: "ciabatta", category: "bakery", unit: "2 pcs", price: 180, stock: 8, store: "pantry", description: "Rustic Italian ciabatta with an open crumb. Toast for bruschetta." },
  { name: "Sourdough Loaf", img: "crusty-bread", category: "bakery", unit: "600 g", price: 320, discountPrice: 280, stock: 10, store: "pantry", description: "Slow-fermented sourdough with a crackly crust, baked in small batches." },
  { name: "Pita Bread", img: "pita-bread", category: "bakery", unit: "6 pcs", price: 160, stock: 14, store: "pantry", description: "Soft pocket pita for shawarma, falafel and dips." },
  // Rice, dal & pantry · Pantry Lane
  { name: "Miniket Rice", img: "miniket-rice", category: "pantry", unit: "5 kg", price: 420, discountPrice: 395, stock: 60, store: "pantry", description: "Everyday polished miniket rice, stone-free. A family of four eats about 8–10 kg a month. GreenBasket own label." },
  { name: "Chinigura Rice", img: "chinigura-rice", category: "pantry", unit: "1 kg", price: 160, stock: 40, store: "pantry", description: "Small-grain aromatic chinigura for polao, khichuri and payesh. GreenBasket own label." },
  { name: "Masoor Dal", img: "masoor-dal", category: "pantry", unit: "1 kg", price: 140, discountPrice: 125, stock: 70, store: "pantry", description: "Fine deshi red lentils that cook soft in 15 minutes. GreenBasket own label." },
  { name: "Moong Dal", img: "mung-dal", category: "pantry", unit: "1 kg", price: 170, stock: 35, store: "pantry", description: "Split yellow moong for bhuna khichuri and light dal. GreenBasket own label." },
  { name: "Lal Atta", img: "atta", category: "pantry", unit: "2 kg", price: 140, stock: 45, store: "pantry", description: "Stone-ground whole wheat flour for soft ruti and paratha. GreenBasket own label." },
  { name: "White Sugar", img: "sugar", category: "pantry", unit: "1 kg", price: 135, stock: 50, store: "pantry", description: "Fine refined sugar for tea, desserts and baking. GreenBasket own label." },
  { name: "Iodized Salt", img: "salt", category: "pantry", unit: "1 kg", price: 42, stock: 90, store: "pantry", description: "Vacuum-evaporated iodized table salt. GreenBasket own label." },
  { name: "Soybean Oil", img: "soybean-oil", category: "pantry", unit: "2 L", price: 370, stock: 40, store: "pantry", description: "Vitamin-A fortified soybean oil for everyday cooking and frying. GreenBasket own label." },
  { name: "Mustard Oil (Ghani)", img: "mustard-oil", category: "pantry", unit: "1 L", price: 320, discountPrice: 295, stock: 22, store: "pantry", description: "Pungent cold-pressed shorisha tel for bhorta, fish and pickles. GreenBasket own label." },
  { name: "Sundarbans Honey", img: "honey", category: "pantry", unit: "500 g", price: 650, discountPrice: 580, stock: 18, store: "pantry", description: "Raw khalisha flower honey collected from the Sundarbans." },
  { name: "Extra Virgin Olive Oil", img: "olive-oil", category: "pantry", unit: "500 ml", price: 950, discountPrice: 850, stock: 10, store: "pantry", description: "Cold-pressed olive oil for salads and light cooking." },
  { name: "Spaghetti", img: "spaghetti", category: "pantry", unit: "500 g", price: 180, stock: 25, store: "pantry", description: "Durum wheat spaghetti that cooks al dente in 9 minutes." },
  { name: "Farfalle Pasta", img: "farfalle", category: "pantry", unit: "500 g", price: 190, stock: 4, store: "pantry", description: "Bow-tie pasta for creamy bakes and pasta salads." },
  // Spices & herbs · Masala Bazaar
  { name: "Cinnamon Sticks (Daruchini)", img: "cinnamon-stick", category: "spices", unit: "100 g", price: 120, stock: 40, store: "masala", description: "Fragrant cinnamon bark for polao, korma and cha." },
  { name: "Green Cardamom (Elach)", img: "cardamom", category: "spices", unit: "50 g", price: 260, discountPrice: 230, stock: 30, store: "masala", description: "Plump green cardamom pods, the soul of biryani and payesh." },
  { name: "Cloves (Labongo)", img: "cloves", category: "spices", unit: "50 g", price: 140, stock: 28, store: "masala", description: "Whole cloves with a warm, intense aroma." },
  { name: "Star Anise", img: "star-anise", category: "spices", unit: "50 g", price: 110, stock: 20, store: "masala", description: "Whole star anise for biryani, garam masala and teas." },
  { name: "Cumin (Jeera)", img: "cumin-seeds", category: "spices", unit: "200 g", price: 180, stock: 35, store: "masala", description: "Ground cumin with an earthy flavour. Toast lightly to release the aroma." },
  { name: "Red Chilli Powder", img: "chilli-powder", category: "spices", unit: "200 g", price: 110, discountPrice: 95, stock: 45, store: "masala", description: "Hot, bright red morich gura for everyday curries." },
  { name: "Saffron (Jafran)", img: "saffron", category: "spices", unit: "1 g", price: 450, stock: 8, store: "masala", description: "Hand-picked saffron threads for kacchi biryani, firni and zarda." },
  { name: "Bay Leaves (Tejpata)", img: "bay-leaves", category: "spices", unit: "50 g", price: 60, stock: 30, store: "masala", description: "Dried tejpata for dal, polao and curries." },
  { name: "Fresh Mint (Pudina)", img: "mint", category: "spices", unit: "1 bunch", price: 25, stock: 0, store: "masala", description: "Cool, fresh pudina for chutney, borhani and lemonade." },
  { name: "Fresh Coriander (Dhonepata)", img: "coriander", category: "spices", unit: "1 bunch", price: 20, stock: 40, store: "masala", description: "Fragrant coriander leaves to finish curries and bhortas." },
  // Snacks & dry fruits · Masala Bazaar
  { name: "Almonds (Kath Badam)", img: "almonds", category: "snacks", unit: "250 g", price: 450, stock: 16, store: "masala", description: "Californian almonds. Soak overnight for a healthy morning snack." },
  { name: "Cashew Nuts", img: "cashews", category: "snacks", unit: "250 g", price: 420, discountPrice: 379, stock: 20, store: "masala", description: "Whole W320 cashews. Snack on them or add to korma and polao." },
  { name: "Roasted Peanuts", img: "peanuts", category: "snacks", unit: "250 g", price: 90, stock: 50, store: "masala", description: "Crunchy salted badam, roasted in small batches." },
  { name: "Medjool Dates", img: "dates", category: "snacks", unit: "500 g", price: 850, discountPrice: 750, stock: 12, store: "masala", description: "Large, soft Medjool dates with caramel sweetness." },
  { name: "Raisins (Kishmish)", img: "raisins", category: "snacks", unit: "250 g", price: 200, stock: 22, store: "masala", description: "Sweet dark raisins for polao, payesh and snacking." },
  { name: "Walnuts (Akhrot)", img: "walnuts", category: "snacks", unit: "250 g", price: 520, stock: 10, store: "masala", description: "Whole walnuts in shell, rich in omega-3." },
  { name: "Pistachios", img: "pistachio", category: "snacks", unit: "200 g", price: 680, discountPrice: 620, stock: 9, store: "masala", description: "Roasted, lightly salted pistachios in shell." },
  { name: "Hazelnuts", img: "hazelnuts", category: "snacks", unit: "200 g", price: 560, stock: 0, store: "masala", description: "Whole roasted hazelnuts for snacking and baking." },
  { name: "Dried Apricots", img: "dried-apricots", category: "snacks", unit: "250 g", price: 480, stock: 14, store: "masala", description: "Soft, tangy-sweet dried apricots, no added sugar." },
  { name: "Dried Figs (Dumur)", img: "figs", category: "snacks", unit: "250 g", price: 520, stock: 11, store: "masala", description: "Fresh-dried figs, naturally sweet and full of fibre." },
  { name: "Dark Chocolate Chunks", img: "dark-chocolate-chip", category: "snacks", unit: "200 g", price: 380, stock: 18, store: "masala", description: "Rich dark chocolate chunks for baking and snacking." },
];

export const CUSTOMERS = [
  { name: "Ayesha Siddiqua", email: "customer@greenbasket.demo", phone: "01712-345678", address: "Flat 4B, House 12, Road 3, Dhanmondi, Dhaka 1205" },
  { name: "Imran Chowdhury", email: "imran@greenbasket.demo", phone: "01812-987654", address: "House 45, Road 11, Banani, Dhaka 1213" },
  { name: "Sadia Rahman", email: "sadia@greenbasket.demo", phone: "01915-223344", address: "Sector 4, Road 2, House 18, Uttara, Dhaka 1230" },
  { name: "Mahmudul Karim", email: "mahmud@greenbasket.demo", phone: "01611-556677", address: "34/2 Shantinagar, Dhaka 1217" },
  { name: "Tasnim Ferdous", email: "tasnim@greenbasket.demo", phone: "01755-889900", address: "Block D, Road 6, Bashundhara R/A, Dhaka 1229" },
  { name: "Arif Hossain", email: "arif@greenbasket.demo", phone: "01313-442211", address: "House 7, Section 6, Mirpur, Dhaka 1216" },
];

export const REVIEW_LINES = [
  { rating: 5, comment: "Super fresh and delivered within the hour. Will order again." },
  { rating: 5, comment: "Exactly as described, well packed. Very happy." },
  { rating: 4, comment: "Good quality, slightly pricier than the bazar but worth the convenience." },
  { rating: 4, comment: "Fresh and tasty. Delivery guy was polite." },
  { rating: 5, comment: "Best I've had in a while, my kids loved it." },
  { rating: 3, comment: "Decent, but one or two pieces were a bit small." },
];
