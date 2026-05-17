export const menu = [
  {
    id: "spicy-chicken-sandwich",
    name: "Spicy Chicken Sandwich",
    category: "Chef Picks",
    description: "Crispy buttermilk chicken, fermented chili glaze, dill aioli, and pickled slaw.",
    price: 13.5,
    spicy: true,
    tags: ["Spicy", "Best Seller"],
    options: [
      {
        key: "size",
        name: "Size",
        choices: [
          { name: "Single", priceDelta: 0 },
          { name: "Double", priceDelta: 4 }
        ]
      }
    ]
  },
  {
    id: "bistro-burger",
    name: "Bistro Burger",
    category: "Grill",
    description: "Grass-fed beef, smoked cheddar, tomato jam, charred onion, and butter lettuce.",
    price: 14.5,
    tags: ["Popular", "Savory"],
    options: [
      {
        key: "size",
        name: "Patty",
        choices: [
          { name: "Single", priceDelta: 0 },
          { name: "Double", priceDelta: 5 }
        ]
      }
    ]
  },
  {
    id: "truffle-fries",
    name: "Truffle Fries",
    category: "Sides",
    description: "Crisp fries with truffle oil, pecorino, herbs, and roasted garlic dip.",
    price: 7.5,
    tags: ["Shareable", "Vegetarian"]
  },
  {
    id: "garden-salad",
    name: "Garden Salad",
    category: "Fresh",
    description: "Little gem lettuce, avocado, snap peas, cucumber ribbons, and citrus vinaigrette.",
    price: 9.25,
    tags: ["Fresh", "Vegan"]
  },
  {
    id: "sparkling-water",
    name: "Sparkling Water",
    category: "Drinks",
    description: "Chilled sparkling mineral water served in your preferred size.",
    price: 3,
    tags: ["Zero Sugar", "Refreshing"],
    options: [
      {
        key: "size",
        name: "Size",
        choices: [
          { name: "Small", priceDelta: 0 },
          { name: "Large", priceDelta: 1.5 }
        ]
      }
    ]
  },
  {
    id: "cold-brew",
    name: "Cold Brew",
    category: "Drinks",
    description: "Single-origin cold brew with optional vanilla cream finish.",
    price: 4.75,
    tags: ["Cafe", "Smooth"],
    options: [
      {
        key: "size",
        name: "Size",
        choices: [
          { name: "Small", priceDelta: 0 },
          { name: "Large", priceDelta: 1.25 }
        ]
      }
    ]
  }
];

export function getMenuItemById(id) {
  return menu.find((item) => item.id === id);
}
