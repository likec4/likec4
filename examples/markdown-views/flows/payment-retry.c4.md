---
id: payment-retry
variant: sequence
links:
  - { url: https://example.com/wiki/payments, title: Payments wiki }
---

# Payment with retries

How the shop API charges the card: alternative outcomes,
parallel bookkeeping and error handling.

---

## [[shop.web]] -> [[shop.api]]: Pays order

---
try: Charge card
---

## [[shop.api]] -> [[payments]]: Charges card

---
alt: Payment result
when: Approved
---

## [[shop.api]] <- [[payments]]: Approved

---
par: Bookkeeping
---

## [[shop.api]] -> [[shop.db]]: Marks order as paid

## [[shop.api]] -> [[warehouse]]: Sends order

```yaml
kind: async
```

---
end: par
else: Declined
---

## [[shop.api]] <- [[payments]]: Declined

The customer is asked for another card.

---
end: alt
catch: Provider unavailable
---

## [[shop.api]] -> [[shop.db]]: Stores order for retry

---
end: try
---

## [[shop.web]] <- [[shop.api]]: Payment status
