import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";

type MenuOption = {
  name: string;
  priceDelta: number;
};

type MenuItem = {
  id: string;
  name: string;
  category: string;
  description: string;
  price: number;
  spicy?: boolean;
  tags: string[];
  options?: {
    key: string;
    name: string;
    choices: MenuOption[];
  }[];
};

type CartLine = {
  lineId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  selectedOptions: Record<string, string>;
  notes?: string;
};

type Cart = {
  items: CartLine[];
  subtotal: number;
  tax: number;
  total: number;
};

type AssistantResponse = {
  reply: string;
  cart: Cart;
  appliedActions: {
    type: string;
    menuItemId?: string;
    quantity?: number;
  }[];
  agent?: {
    providerId: string;
    providerName: string;
    model: string;
    source: string;
    fallbackFrom?: string;
  };
};

type AgentProvider = {
  id: string;
  name: string;
  available: boolean;
  defaultModel: string;
  models: string[];
};

type AssistantProvidersResponse = {
  defaultProviderId: string;
  providers: AgentProvider[];
};

type AgentSelection = {
  providerId: string;
  model: string;
};

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD"
});

const emptyCart: Cart = {
  items: [],
  subtotal: 0,
  tax: 0,
  total: 0
};

const starterMessages = [
  "Add two spicy chicken sandwiches and a large water",
  "Remove one sandwich and add truffle fries",
  "Make the burger a double and keep everything else"
];

export default function App() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<Cart>(emptyCart);
  const [selectedChoices, setSelectedChoices] = useState<Record<string, Record<string, string>>>({});
  const [providers, setProviders] = useState<AgentProvider[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<AgentSelection>({
    providerId: "rule-based",
    model: "deterministic-parser"
  });
  const [chatInput, setChatInput] = useState("");
  const [activeAgentLabel, setActiveAgentLabel] = useState("Rule-Based Agent · deterministic-parser");
  const [assistantReply, setAssistantReply] = useState(
    "Hi, I can update your order in plain English. Try asking for spicy items, size changes, or removals."
  );
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [submittingChat, setSubmittingChat] = useState(false);

  useEffect(() => {
    void loadMenu();
    void loadProviders();
  }, []);

  const cartCount = useMemo(() => cart.items.reduce((sum, item) => sum + item.quantity, 0), [cart.items]);

  async function loadMenu() {
    try {
      const response = await fetch(`${API_BASE_URL}/menu`);
      if (!response.ok) {
        throw new Error("Menu request failed");
      }
      const data = (await response.json()) as { menu: MenuItem[] };
      setMenu(data.menu);
      setSelectedChoices(
        Object.fromEntries(
          data.menu.map((item) => [
            item.id,
            Object.fromEntries((item.options ?? []).map((option) => [option.key, option.choices[0].name]))
          ])
        )
      );
    } catch (error) {
      Alert.alert("Connection issue", "Unable to load the menu. Make sure the API is running on port 4000.");
    } finally {
      setLoadingMenu(false);
    }
  }

  async function loadProviders() {
    try {
      const response = await fetch(`${API_BASE_URL}/assistant/providers`);
      if (!response.ok) {
        throw new Error("Providers request failed");
      }
      const data = (await response.json()) as AssistantProvidersResponse;
      setProviders(data.providers);

      const preferredProvider =
        data.providers.find((provider) => provider.id === data.defaultProviderId) ??
        data.providers.find((provider) => provider.id === "rule-based") ??
        data.providers[0];

      if (preferredProvider) {
        setSelectedAgent({
          providerId: preferredProvider.id,
          model: preferredProvider.defaultModel
        });
        setActiveAgentLabel(`${preferredProvider.name} · ${preferredProvider.defaultModel}`);
      }
    } catch (error) {
      setProviders([
        {
          id: "rule-based",
          name: "Rule-Based Agent",
          available: true,
          defaultModel: "deterministic-parser",
          models: ["deterministic-parser"]
        }
      ]);
    }
  }

  function chooseProvider(provider: AgentProvider) {
    setSelectedAgent({
      providerId: provider.id,
      model: provider.defaultModel
    });
    setActiveAgentLabel(`${provider.name} · ${provider.defaultModel}`);
  }

  async function syncCartWithAssistant(message: string) {
    setSubmittingChat(true);
    try {
      const response = await fetch(`${API_BASE_URL}/assistant/order`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message,
          cart,
          agent: selectedAgent
        })
      });
      if (!response.ok) {
        throw new Error("Assistant request failed");
      }
      const data = (await response.json()) as AssistantResponse;
      setCart(data.cart);
      setAssistantReply(data.reply);
      if (data.agent) {
        const fallbackLabel = data.agent.fallbackFrom ? ` (fallback from ${data.agent.fallbackFrom})` : "";
        setActiveAgentLabel(`${data.agent.providerName} · ${data.agent.model}${fallbackLabel}`);
      }
      return true;
    } catch (error) {
      Alert.alert("Assistant offline", "The backend could not process your request. Start the API and try again.");
      return false;
    } finally {
      setSubmittingChat(false);
    }
  }

  async function addItemByTap(item: MenuItem) {
    const optionValues = Object.values(selectedChoices[item.id] ?? {});
    const optionPrompt = optionValues.length > 0 ? ` ${optionValues.join(" ")}` : "";
    await syncCartWithAssistant(`Add 1 ${item.name}${optionPrompt}`);
  }

  async function submitAssistantMessage(messageOverride?: string) {
    const message = (messageOverride ?? chatInput).trim();
    if (!message) {
      return;
    }
    const success = await syncCartWithAssistant(message);
    if (success) {
      setChatInput("");
    }
  }

  function updateSelectedChoice(itemId: string, optionKey: string, choiceName: string) {
    setSelectedChoices((current) => ({
      ...current,
      [itemId]: {
        ...(current[itemId] ?? {}),
        [optionKey]: choiceName
      }
    }));
  }

  async function incrementCartItem(item: CartLine) {
    const optionPrompt = Object.values(item.selectedOptions).join(" ");
    await syncCartWithAssistant(`Add 1 ${item.name} ${optionPrompt}`);
  }

  async function decrementCartItem(item: CartLine) {
    const optionPrompt = Object.values(item.selectedOptions).join(" ");
    await syncCartWithAssistant(`Remove 1 ${item.name} ${optionPrompt}`);
  }

  async function changeCartVariant(item: CartLine, nextVariant: string) {
    await syncCartWithAssistant(`Make ${item.name} ${nextVariant.toLowerCase()}`);
  }

  return (
    <LinearGradient colors={["#F4ECDF", "#E8D7C2", "#17302C"]} style={styles.screen}>
      <ExpoStatusBar style="dark" />
      <SafeAreaView style={styles.safeArea}>
        <StatusBar barStyle="dark-content" />
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.heroCard}>
            <Text style={styles.eyebrow}>Viridien Take-Home</Text>
            <Text style={styles.heroTitle}>The Intelligent Bistro</Text>
            <Text style={styles.heroSubtitle}>
              A polished mobile ordering experience where a concierge-style assistant updates the cart for you.
            </Text>
          </View>

          <View style={styles.assistantCard}>
            <View style={styles.assistantHeader}>
              <Text style={styles.sectionTitle}>Concierge</Text>
              <Text style={styles.agentLabel}>{activeAgentLabel}</Text>
            </View>

            <Text style={styles.agentCaption}>Switch the ordering agent plugin and model without changing the app.</Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.providerRow}>
              {providers.map((provider) => {
                const selected = selectedAgent.providerId === provider.id;
                return (
                  <Pressable
                    key={provider.id}
                    onPress={() => chooseProvider(provider)}
                    style={[styles.providerChip, selected && styles.providerChipSelected, !provider.available && styles.providerChipUnavailable]}
                  >
                    <Text style={[styles.providerChipTitle, selected && styles.providerChipTitleSelected]}>
                      {provider.name}
                    </Text>
                    <Text style={[styles.providerChipMeta, selected && styles.providerChipMetaSelected]}>
                      {provider.available ? provider.models[0] : `${provider.models[0]} · fallback`}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.assistantBubble}>{assistantReply}</Text>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.promptRow}>
              {starterMessages.map((message) => (
                <Pressable
                  key={message}
                  onPress={() => void submitAssistantMessage(message)}
                  style={styles.promptChip}
                >
                  <Text style={styles.promptChipText}>{message}</Text>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.chatComposer}>
              <TextInput
                value={chatInput}
                onChangeText={setChatInput}
                placeholder="Tell the assistant what to change..."
                placeholderTextColor="#7A6E66"
                style={styles.chatInput}
              />
              <Pressable
                disabled={submittingChat}
                onPress={() => void submitAssistantMessage()}
                style={[styles.sendButton, submittingChat && styles.disabledButton]}
              >
                {submittingChat ? <ActivityIndicator color="#FFF9F1" /> : <Text style={styles.sendButtonText}>Send</Text>}
              </Pressable>
            </View>
          </View>

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitleDark}>Full Menu</Text>
            <Text style={styles.sectionCaptionDark}>Tap to add fast, then refine with AI.</Text>
          </View>

          {loadingMenu ? (
            <View style={styles.loaderWrap}>
              <ActivityIndicator size="large" color="#17302C" />
            </View>
          ) : (
            menu.map((item) => (
              <View key={item.id} style={styles.menuCard}>
                <View style={styles.menuCardHeader}>
                  <View style={styles.menuMeta}>
                    <Text style={styles.menuCategory}>{item.category}</Text>
                    <Text style={styles.menuTitle}>{item.name}</Text>
                  </View>
                  <Text style={styles.menuPrice}>{currency.format(item.price)}</Text>
                </View>
                <Text style={styles.menuDescription}>{item.description}</Text>
                <View style={styles.tagRow}>
                  {item.tags.map((tag) => (
                    <View key={tag} style={styles.tag}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
                {(item.options ?? []).map((option) => (
                  <View key={option.key} style={styles.optionRow}>
                    {option.choices.map((choice) => {
                      const selected = selectedChoices[item.id]?.[option.key] === choice.name;
                      return (
                        <Pressable
                          key={choice.name}
                          onPress={() => updateSelectedChoice(item.id, option.key, choice.name)}
                          style={[styles.optionChip, selected && styles.optionChipSelected]}
                        >
                          <Text style={[styles.optionChipText, selected && styles.optionChipTextSelected]}>
                            {choice.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
                <Pressable onPress={() => void addItemByTap(item)} style={styles.addButton}>
                  <Text style={styles.addButtonText}>Add To Cart</Text>
                </Pressable>
              </View>
            ))
          )}

          <View style={styles.cartCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Live Cart</Text>
              <Text style={styles.sectionCaption}>{cartCount} active items</Text>
            </View>

            {cart.items.length === 0 ? (
              <Text style={styles.emptyState}>Your cart is empty. Start with a featured item or message the concierge.</Text>
            ) : (
              cart.items.map((item) => (
                <View key={item.lineId} style={styles.cartRow}>
                  <View style={styles.cartInfo}>
                    <Text style={styles.cartItemTitle}>
                      {item.quantity} x {item.name}
                    </Text>
                    <Text style={styles.cartItemMeta}>
                      {Object.entries(item.selectedOptions)
                        .map(([, value]) => value)
                        .join(" • ") || "Standard"}
                    </Text>
                    {item.selectedOptions.size ? (
                      <View style={styles.cartActionRow}>
                        {["Single", "Double", "Small", "Large"].includes(item.selectedOptions.size) ? (
                          ["Single", "Double", "Small", "Large"]
                            .filter((variant) =>
                              item.selectedOptions.size === "Small" || item.selectedOptions.size === "Large"
                                ? variant === "Small" || variant === "Large"
                                : variant === "Single" || variant === "Double"
                            )
                            .map((variant) => {
                              const selected = item.selectedOptions.size === variant;
                              return (
                                <Pressable
                                  key={variant}
                                  onPress={() => void changeCartVariant(item, variant)}
                                  style={[styles.cartVariantChip, selected && styles.cartVariantChipSelected]}
                                >
                                  <Text
                                    style={[
                                      styles.cartVariantChipText,
                                      selected && styles.cartVariantChipTextSelected
                                    ]}
                                  >
                                    {variant}
                                  </Text>
                                </Pressable>
                              );
                            })
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.cartSide}>
                    <Text style={styles.cartItemPrice}>{currency.format(item.totalPrice)}</Text>
                    <View style={styles.stepper}>
                      <Pressable onPress={() => void decrementCartItem(item)} style={styles.stepperButton}>
                        <Text style={styles.stepperText}>-</Text>
                      </Pressable>
                      <Text style={styles.stepperValue}>{item.quantity}</Text>
                      <Pressable onPress={() => void incrementCartItem(item)} style={styles.stepperButton}>
                        <Text style={styles.stepperText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ))
            )}

            <View style={styles.totalsCard}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Subtotal</Text>
                <Text style={styles.totalValue}>{currency.format(cart.subtotal)}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Tax</Text>
                <Text style={styles.totalValue}>{currency.format(cart.tax)}</Text>
              </View>
              <View style={styles.totalRow}>
                <Text style={styles.totalAccent}>Total</Text>
                <Text style={styles.totalAccent}>{currency.format(cart.total)}</Text>
              </View>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1
  },
  safeArea: {
    flex: 1
  },
  content: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 18
  },
  heroCard: {
    backgroundColor: "rgba(255, 249, 241, 0.88)",
    borderRadius: 28,
    padding: 22,
    shadowColor: "#0B1714",
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 14 },
    elevation: 8
  },
  eyebrow: {
    color: "#7C4D36",
    fontSize: 12,
    letterSpacing: 1.6,
    textTransform: "uppercase",
    marginBottom: 8,
    fontWeight: "700"
  },
  heroTitle: {
    color: "#17302C",
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "800"
  },
  heroSubtitle: {
    color: "#3D4D49",
    fontSize: 15,
    lineHeight: 22,
    marginTop: 10
  },
  assistantCard: {
    backgroundColor: "#17302C",
    borderRadius: 28,
    padding: 20
  },
  assistantHeader: {
    gap: 6
  },
  agentLabel: {
    color: "#D8E5E1",
    fontSize: 12,
    fontWeight: "700"
  },
  agentCaption: {
    color: "#9DB3AD",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 12
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16
  },
  sectionTitle: {
    color: "#F8EDE1",
    fontSize: 22,
    fontWeight: "800"
  },
  sectionCaption: {
    color: "#A8BDB7",
    fontSize: 12,
    fontWeight: "600"
  },
  sectionTitleDark: {
    color: "#17302C",
    fontSize: 22,
    fontWeight: "800"
  },
  sectionCaptionDark: {
    color: "#47615A",
    fontSize: 12,
    fontWeight: "600"
  },
  assistantBubble: {
    backgroundColor: "#234640",
    color: "#F8EDE1",
    fontSize: 15,
    lineHeight: 22,
    borderRadius: 20,
    padding: 16,
    marginTop: 16
  },
  promptRow: {
    gap: 10,
    paddingVertical: 14
  },
  providerRow: {
    gap: 10,
    paddingTop: 14,
    paddingBottom: 4
  },
  providerChip: {
    backgroundColor: "#234640",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minWidth: 164,
    borderWidth: 1,
    borderColor: "rgba(255, 249, 241, 0.08)"
  },
  providerChipSelected: {
    backgroundColor: "#F3E4D2",
    borderColor: "#F3E4D2"
  },
  providerChipUnavailable: {
    opacity: 0.55
  },
  providerChipTitle: {
    color: "#F6EEE5",
    fontSize: 13,
    fontWeight: "800"
  },
  providerChipTitleSelected: {
    color: "#17302C"
  },
  providerChipMeta: {
    color: "#A8BDB7",
    fontSize: 12,
    marginTop: 4
  },
  providerChipMetaSelected: {
    color: "#5B6B67"
  },
  promptChip: {
    backgroundColor: "#F3E4D2",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    maxWidth: 270
  },
  promptChipText: {
    color: "#18302C",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "600"
  },
  chatComposer: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center"
  },
  chatInput: {
    flex: 1,
    backgroundColor: "#FFF9F1",
    color: "#17302C",
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15
  },
  sendButton: {
    backgroundColor: "#D97642",
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    minWidth: 74,
    alignItems: "center"
  },
  disabledButton: {
    opacity: 0.75
  },
  sendButtonText: {
    color: "#FFF9F1",
    fontSize: 14,
    fontWeight: "800"
  },
  loaderWrap: {
    paddingVertical: 48
  },
  menuCard: {
    backgroundColor: "rgba(255, 248, 238, 0.96)",
    borderRadius: 26,
    padding: 18,
    gap: 12
  },
  menuCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16
  },
  menuMeta: {
    flex: 1
  },
  menuCategory: {
    color: "#8B5D44",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 1.1
  },
  menuTitle: {
    color: "#132A26",
    fontSize: 20,
    fontWeight: "800",
    marginTop: 4
  },
  menuPrice: {
    color: "#17302C",
    fontSize: 18,
    fontWeight: "800"
  },
  menuDescription: {
    color: "#475955",
    fontSize: 14,
    lineHeight: 20
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  tag: {
    backgroundColor: "#E7D8C7",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  tagText: {
    color: "#6F503E",
    fontSize: 12,
    fontWeight: "700"
  },
  optionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  optionChip: {
    borderWidth: 1,
    borderColor: "#D5C2AF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  optionChipSelected: {
    backgroundColor: "#17302C",
    borderColor: "#17302C"
  },
  optionChipText: {
    color: "#6F503E",
    fontSize: 12,
    fontWeight: "700"
  },
  optionChipTextSelected: {
    color: "#FFF8EF"
  },
  addButton: {
    backgroundColor: "#17302C",
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: "center"
  },
  addButtonText: {
    color: "#FFF8EF",
    fontSize: 14,
    fontWeight: "800"
  },
  cartCard: {
    backgroundColor: "#10231F",
    borderRadius: 28,
    padding: 20,
    marginBottom: 30
  },
  emptyState: {
    color: "#C4D2CD",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 18
  },
  cartRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 249, 241, 0.08)"
  },
  cartInfo: {
    flex: 1
  },
  cartSide: {
    alignItems: "flex-end",
    gap: 10
  },
  cartItemTitle: {
    color: "#FFF9F1",
    fontSize: 15,
    fontWeight: "700"
  },
  cartItemMeta: {
    color: "#9FB7B0",
    fontSize: 13,
    marginTop: 4
  },
  cartActionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
    flexWrap: "wrap"
  },
  cartVariantChip: {
    borderWidth: 1,
    borderColor: "#45655F",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  cartVariantChipSelected: {
    backgroundColor: "#F1E3CF",
    borderColor: "#F1E3CF"
  },
  cartVariantChipText: {
    color: "#C7D4D0",
    fontSize: 12,
    fontWeight: "700"
  },
  cartVariantChipTextSelected: {
    color: "#17302C"
  },
  cartItemPrice: {
    color: "#FFF9F1",
    fontSize: 15,
    fontWeight: "700"
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10
  },
  stepperButton: {
    backgroundColor: "#274540",
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center"
  },
  stepperText: {
    color: "#FFF9F1",
    fontSize: 18,
    fontWeight: "700"
  },
  stepperValue: {
    color: "#FFF9F1",
    fontSize: 14,
    fontWeight: "700",
    minWidth: 14,
    textAlign: "center"
  },
  totalsCard: {
    backgroundColor: "#17302C",
    borderRadius: 20,
    padding: 16,
    marginTop: 16,
    gap: 10
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between"
  },
  totalLabel: {
    color: "#A9BEB8",
    fontSize: 14
  },
  totalValue: {
    color: "#EDE2D4",
    fontSize: 14,
    fontWeight: "700"
  },
  totalAccent: {
    color: "#FFF9F1",
    fontSize: 17,
    fontWeight: "800"
  }
});
