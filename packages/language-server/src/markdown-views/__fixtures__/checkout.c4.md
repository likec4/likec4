---
variant: sequence
tags: [checkout, '#critical']
order: 3
links:
  - https://example.com/jira/PROJ-1
  - { url: https://example.com/wiki, title: Wiki }
routing: ortho
---

# Checkout flow of [[shop]]

A customer checks out the cart. The flow covers payment and stock reservation.

See also [[view:index|the landscape]].

---

## [[shop.customer]] -> [[shop.web]]: Opens cart

The customer opens the cart page.

### Details

- the cart is loaded from [[shop.api]]
- prices are recalculated

## [[shop.web]] -> [[shop.api]]

```yaml
title: POST /orders
technology: HTTPS
line: dashed
navigateTo: create-order
```

Creates the order in `pending` state.

```yaml
# not properties, just an example payload
items: 3
```

---
par: Reserve and charge
---

## [[shop.api]] -> [[shop.stock]]: Reserve items

## [[shop.api]] -> [[shop.payments]]: Charge card

---
end: par
alt: Payment result
when: Card declined
---

## [[shop.api]] <- [[shop.payments]]: Declined

```yaml
color: red
```

---
else:
---

## [[shop.api]] <- [[shop.payments]]: Approved

---
end: alt
---

Afterwards the customer sees the order confirmation.

## [[shop.api]] -> [[shop.web]]: Order confirmed
