# Intelligent Bistro

Viridien take-home submission scaffold for an AI-assisted restaurant ordering experience.

## What is built

- `apps/mobile`: an Expo React Native app with:
  - premium single-screen mobile layout
  - full menu browsing
  - tap-to-add interactions
  - cart quantity steppers
  - quick variant switching for supported items
  - conversational assistant composer with starter prompts
- `services/api`: a Node.js + Express backend with:
  - menu endpoint
  - health endpoint
  - assistant endpoint that converts natural language into structured cart updates
  - plugin-style agent registry so you can swap providers/models without changing the mobile client

## Repo structure

```text
apps/
  mobile/
services/
  api/
```

## Agent plugins

The backend now supports a pluggable agent layer:

- `rule-based`: deterministic local parser, no API keys required
- `openai-compatible`: any model behind an OpenAI-style `/chat/completions` endpoint
- `anthropic`: Claude via Anthropic's Messages API
- `gemini`: Gemini via Google's Generative Language API

The mobile app fetches available providers from `GET /assistant/providers` and lets you switch them live in the UI.

## Backend behavior

`POST /assistant/order` accepts:

```json
{
  "message": "Add two spicy chicken sandwiches and a large water",
  "cart": {
    "items": [],
    "subtotal": 0,
    "tax": 0,
    "total": 0
  },
  "agent": {
    "providerId": "openai-compatible",
    "model": "gpt-4.1-mini"
  }
}
```

It returns:

```json
{
  "reply": "Your cart now has 2 x Spicy Chicken Sandwich (Single); 1 x Sparkling Water (Large). Total is $34.82.",
  "cart": {
    "items": [],
    "subtotal": 0,
    "tax": 0,
    "total": 0
  },
  "appliedActions": [
    {
      "type": "add",
      "menuItemId": "spicy-chicken-sandwich",
      "quantity": 2
    }
  ],
  "agent": {
    "providerId": "openai-compatible",
    "providerName": "OpenAI-Compatible Agent",
    "model": "gpt-4.1-mini",
    "source": "remote"
  }
}
```

## Local setup

1. Install dependencies from the repo root:

```bash
npm install
```

Optional: configure a real model provider before starting the API. Examples:

```bash
export DEFAULT_AGENT_PROVIDER=openai-compatible
export OPENAI_COMPATIBLE_PROVIDER_NAME=OpenRouter
export OPENAI_COMPATIBLE_BASE_URL=https://openrouter.ai/api/v1
export OPENAI_COMPATIBLE_API_KEY=your-key
export OPENAI_COMPATIBLE_MODEL=openai/gpt-4.1-mini
```

Or with Anthropic:

```bash
export DEFAULT_AGENT_PROVIDER=anthropic
export ANTHROPIC_API_KEY=your-key
export ANTHROPIC_MODEL=claude-3-5-sonnet-latest
```

Or with Gemini:

```bash
export DEFAULT_AGENT_PROVIDER=gemini
export GEMINI_API_KEY=your-key
export GEMINI_MODEL=gemini-2.5-flash
```

2. Start the API:

```bash
npm run dev:api
```

3. Start the mobile app in a second terminal:

```bash
npm run dev:mobile
```

4. If you are testing on a physical phone, set the API host before launching Expo:

```bash
EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_IP:4000 npm run dev:mobile
```

## Demo script for Loom

1. Show the hero, featured concierge area, and menu polish.
2. Tap to add a menu item from the UI.
3. Use the stepper to increase and decrease quantity.
4. Switch an item variant in-cart, like `Single` to `Double`.
5. Send a natural-language request such as:
   - `Add two spicy chicken sandwiches and a large water`
   - `Remove one sandwich and add truffle fries`
   - `Make the burger a double`
6. Briefly explain:
   - Expo client in `apps/mobile/App.tsx`
   - parsing logic in `services/api/src/intelligence.js`
   - menu model in `services/api/src/menu.js`

## Notes

- The rule-based provider remains available as a zero-config fallback.
- The `openai-compatible` adapter is the most flexible option because it can point at OpenAI or any OpenAI-style gateway.
- Example environment variables are in `services/api/.env.example`.
