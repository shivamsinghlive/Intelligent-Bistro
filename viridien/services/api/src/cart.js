import { getMenuItemById, menu } from "./menu.js";

export function buildLineId(menuItemId, selectedOptions) {
  const optionsKey = Object.entries(selectedOptions)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}:${value}`)
    .join("|");

  return `${menuItemId}__${optionsKey}`;
}

export function computeUnitPrice(item, selectedOptions) {
  let price = item.price;

  for (const option of item.options ?? []) {
    const choiceName = selectedOptions[option.key];
    const choice = option.choices.find((candidate) => candidate.name === choiceName);
    if (choice) {
      price += choice.priceDelta;
    }
  }

  return Number(price.toFixed(2));
}

export function summarizeCart(cart) {
  if (cart.items.length === 0) {
    return "Your cart is now empty.";
  }

  const summary = cart.items
    .map((item) => {
      const optionSummary = Object.values(item.selectedOptions).join(", ");
      return `${item.quantity} x ${item.name}${optionSummary ? ` (${optionSummary})` : ""}`;
    })
    .join("; ");

  return `Your cart now has ${summary}. Total is $${cart.total.toFixed(2)}.`;
}

function safeQuantity(quantity) {
  return Number.isFinite(quantity) && quantity > 0 ? Math.max(1, Math.round(quantity)) : 1;
}

function withDefaultOptions(item, selectedOptions = {}) {
  const resolvedOptions = {};

  for (const option of item.options ?? []) {
    const requestedChoice = selectedOptions[option.key];
    const matchedChoice = option.choices.find((choice) => choice.name === requestedChoice);
    resolvedOptions[option.key] = matchedChoice ? matchedChoice.name : option.choices[0].name;
  }

  return resolvedOptions;
}

function normalizeCartTotals(items) {
  const subtotal = Number(items.reduce((sum, item) => sum + item.totalPrice, 0).toFixed(2));
  const tax = Number((subtotal * 0.08875).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));

  return {
    items,
    subtotal,
    tax,
    total
  };
}

function buildUnrecognizedReply() {
  return `I couldn't confidently map that request to the menu. Try referencing items like ${menu
    .slice(0, 4)
    .map((item) => item.name)
    .join(", ")}.`;
}

export function applyActionPlan(actionPlan, incomingCart) {
  const cart = structuredClone(incomingCart);
  cart.items = [...cart.items];

  const appliedActions = [];

  for (const action of actionPlan.actions ?? []) {
    const item = getMenuItemById(action.menuItemId);
    if (!item) {
      continue;
    }

    const quantity = safeQuantity(action.quantity);
    const selectedOptions = withDefaultOptions(item, action.selectedOptions);
    const lineId = buildLineId(item.id, selectedOptions);
    let existingLineIndex = cart.items.findIndex((cartItem) => cartItem.lineId === lineId);

    if (existingLineIndex < 0 && action.type !== "add") {
      existingLineIndex = cart.items.findIndex((cartItem) => cartItem.menuItemId === item.id);
    }

    if (action.type === "remove") {
      if (existingLineIndex >= 0) {
        const existingLine = cart.items[existingLineIndex];
        const nextQuantity = existingLine.quantity - quantity;
        if (nextQuantity > 0) {
          cart.items[existingLineIndex] = {
            ...existingLine,
            quantity: nextQuantity,
            totalPrice: Number((existingLine.unitPrice * nextQuantity).toFixed(2))
          };
        } else {
          cart.items.splice(existingLineIndex, 1);
        }
        appliedActions.push({ type: "remove", menuItemId: item.id, quantity });
      }
      continue;
    }

    const unitPrice = computeUnitPrice(item, selectedOptions);

    if (existingLineIndex >= 0) {
      const current = cart.items[existingLineIndex];
      const nextQuantity = action.type === "update" ? safeQuantity(action.quantity ?? current.quantity) : current.quantity + quantity;
      cart.items[existingLineIndex] = {
        ...current,
        lineId,
        quantity: nextQuantity,
        menuItemId: item.id,
        name: item.name,
        unitPrice,
        totalPrice: Number((unitPrice * nextQuantity).toFixed(2)),
        selectedOptions
      };
      appliedActions.push({ type: "update", menuItemId: item.id, quantity: nextQuantity });
      continue;
    }

    cart.items.push({
      lineId,
      menuItemId: item.id,
      name: item.name,
      quantity,
      unitPrice,
      totalPrice: Number((unitPrice * quantity).toFixed(2)),
      selectedOptions
    });
    appliedActions.push({ type: "add", menuItemId: item.id, quantity });
  }

  const safeCart = normalizeCartTotals(cart.items);
  const reply =
    appliedActions.length === 0 ? buildUnrecognizedReply() : actionPlan.reply?.trim() || summarizeCart(safeCart);

  return {
    reply,
    cart: safeCart,
    appliedActions
  };
}
