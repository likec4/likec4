---
variant: sequence
tags: [checkout]
---

# Checkout (Markdown)

The customer checks out the cart.
Same process as the DSL view `dsl_checkout`, written as documentation.

---

## [[customer]] -> [[shop.web]]: Opens cart

The customer reviews the items and presses **Checkout**.

## [[shop.web]] -> [[shop.api]]

```yaml
title: POST /orders
technology: HTTPS
```

The web shop submits the cart.

## [[shop.api]] -> [[shop.db]]: Creates order

The order is stored with status `pending`.

## [[shop.api]] -> [[payments]]: Charges card

## [[shop.api]] <- [[payments]]: Payment approved

## [[shop.api]] -> [[warehouse]]: Sends order

```yaml
kind: async
```

The [[warehouse]] picks and ships the order asynchronously.

## [[shop.web]] <- [[shop.api]]: Order confirmed

See also [[view:payment-retry]].
