import { getMenuItemById, menu } from "./menu.js";
import { applyActionPlan, buildLineId, summarizeCart } from "./cart.js";

const quantityWords = new Map([
  ["a", 1],
  ["an", 1],
  ["one", 1],
  ["two", 2],
  ["three", 3],
  ["four", 4],
  ["five", 5]
]);

function normalizeText(text) {
  return text.toLowerCase().replace(/[^\w\s]/g, " ");
}

function inferQuantity(segment) {
  const match = segment.match(/\b(\d+)\b/);
  if (match) {
    return { quantity: Number(match[1]), explicit: true };
  }

  for (const [word, value] of quantityWords.entries()) {
    if (segment.includes(` ${word} `) || segment.startsWith(`${word} `)) {
      return { quantity: value, explicit: true };
    }
  }

  return { quantity: 1, explicit: false };
}

function inferMenuItem(segment) {
  const aliases = [
    ["spicy chicken sandwich", "spicy-chicken-sandwich"],
    ["chicken sandwich", "spicy-chicken-sandwich"],
    ["sandwich", "spicy-chicken-sandwich"],
    ["burger", "bistro-burger"],
    ["bistro burger", "bistro-burger"],
    ["fries", "truffle-fries"],
    ["truffle fries", "truffle-fries"],
    ["salad", "garden-salad"],
    ["garden salad", "garden-salad"],
    ["sparkling water", "sparkling-water"],
    ["water", "sparkling-water"],
    ["cold brew", "cold-brew"],
    ["coffee", "cold-brew"]
  ];

  const hit = aliases.find(([alias]) => segment.includes(alias));
  return hit ? getMenuItemById(hit[1]) : null;
}

function inferOptions(segment, item) {
  const selectedOptions = {};

  if (!item.options) {
    return selectedOptions;
  }

  for (const option of item.options) {
    const matchedChoice = option.choices.find((choice) => segment.includes(choice.name.toLowerCase()));
    if (matchedChoice) {
      selectedOptions[option.key] = matchedChoice.name;
    } else {
      selectedOptions[option.key] = option.choices[0].name;
    }
  }

  return selectedOptions;
}

function findExistingLineIndex(cart, itemId) {
  return cart.items.findIndex((cartItem) => cartItem.menuItemId === itemId);
}

export function parseCartIntent(message, incomingCart) {
  const normalized = ` ${normalizeText(message)} `;
  const segments = normalized
    .split(/\band\b|,/)
    .map((part) => part.trim())
    .filter(Boolean);

  const actions = [];

  for (const segment of segments) {
    const item = inferMenuItem(segment);
    if (!item) {
      continue;
    }

    const { quantity, explicit: hasExplicitQuantity } = inferQuantity(segment);
    const selectedOptions = inferOptions(segment, item);
    const lineId = buildLineId(item.id, selectedOptions);
    let existingLineIndex = incomingCart.items.findIndex((cartItem) => cartItem.lineId === lineId);
    const wantsRemoval = /\bremove\b|\bdelete\b|\bwithout\b/.test(segment);
    const wantsSet = /\bmake\b|\bchange\b|\bupdate\b/.test(segment);

    if (existingLineIndex < 0 && (wantsRemoval || wantsSet)) {
      existingLineIndex = findExistingLineIndex(incomingCart, item.id);
    }

    if (wantsRemoval) {
      if (existingLineIndex >= 0) {
        actions.push({ type: "remove", menuItemId: item.id, quantity, selectedOptions });
      }
      continue;
    }

    actions.push({
      type: existingLineIndex >= 0 && wantsSet ? "update" : "add",
      menuItemId: item.id,
      quantity: existingLineIndex >= 0 && wantsSet && !hasExplicitQuantity ? undefined : quantity,
      selectedOptions
    });
  }

  const result = applyActionPlan({ actions }, incomingCart);
  return result.appliedActions.length === 0
    ? {
        ...result,
        reply: `I couldn't confidently map that request to the menu. Try referencing items like ${menu
          .slice(0, 4)
          .map((entry) => entry.name)
          .join(", ")}.`
      }
    : {
        ...result,
        reply: summarizeCart(result.cart)
      };
}
