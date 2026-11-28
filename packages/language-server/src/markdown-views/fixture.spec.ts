import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from './__test__/helpers'

const fixture = readFileSync(new URL('./__fixtures__/checkout.c4.md', import.meta.url), 'utf-8')

describe('fixture: checkout.c4.md', () => {
  const { view, diagnostics, refs, steps } = parse(fixture)

  it('has no diagnostics', () => {
    expect(diagnostics()).toEqual([])
  })

  it('produces the view', () => {
    expect(view).toMatchInlineSnapshot(`
      {
        "_type": "dynamic",
        "description": {
          "md": "A customer checks out the cart. The flow covers payment and stock reservation.

      See also [[view:index|the landscape]].",
        },
        "id": "checkout",
        "links": [
          {
            "url": "https://example.com/jira/PROJ-1",
          },
          {
            "title": "Wiki",
            "url": "https://example.com/wiki",
          },
        ],
        "order": 3,
        "routing": "ortho",
        "rules": [],
        "steps": [
          {
            "astPath": "/steps@0",
            "notes": {
              "md": "The customer opens the cart page.

      ### Details

      - the cart is loaded from [[shop.api]]
      - prices are recalculated",
            },
            "source": "shop.customer",
            "target": "shop.web",
            "title": "Opens cart",
          },
          {
            "astPath": "/steps@1",
            "line": "dashed",
            "navigateTo": "create-order",
            "notes": {
              "md": "Creates the order in \`pending\` state.

      \`\`\`yaml
      # not properties, just an example payload
      items: 3
      \`\`\`",
            },
            "source": "shop.web",
            "target": "shop.api",
            "technology": "HTTPS",
            "title": "POST /orders",
          },
          {
            "_type": "par",
            "steps": [
              {
                "astPath": "/steps@2/steps@0",
                "source": "shop.api",
                "target": "shop.stock",
                "title": "Reserve items",
              },
              {
                "astPath": "/steps@2/steps@1",
                "source": "shop.api",
                "target": "shop.payments",
                "title": "Charge card",
              },
            ],
            "title": "Reserve and charge",
          },
          {
            "_type": "alt",
            "branches": [
              {
                "_type": "when",
                "steps": [
                  {
                    "astPath": "/steps@3/branches@0/steps@0",
                    "color": "red",
                    "isBackward": true,
                    "source": "shop.payments",
                    "target": "shop.api",
                    "title": "Declined",
                  },
                ],
                "title": "Card declined",
              },
              {
                "_type": "else",
                "steps": [
                  {
                    "astPath": "/steps@3/branches@1/steps@0",
                    "isBackward": true,
                    "source": "shop.payments",
                    "target": "shop.api",
                    "title": "Approved",
                  },
                ],
              },
            ],
            "title": "Payment result",
          },
          {
            "astPath": "/steps@4",
            "source": "shop.api",
            "target": "shop.web",
            "title": "Order confirmed",
          },
        ],
        "tags": [
          "checkout",
          "critical",
        ],
        "title": "Checkout flow of shop",
        "variant": "sequence",
      }
    `)
  })

  it('collects refs', () => {
    expect(refs()).toMatchInlineSnapshot(`
      [
        {
          "context": "view-title",
          "full": "[[shop]]",
          "kind": "element",
          "target": "shop",
          "text": "shop",
        },
        {
          "context": "view-description",
          "full": "[[view:index|the landscape]]",
          "kind": "view",
          "target": "index",
          "text": "index",
        },
        {
          "context": "step-source",
          "full": "[[shop.customer]]",
          "kind": "element",
          "target": "shop.customer",
          "text": "shop.customer",
        },
        {
          "context": "step-target",
          "full": "[[shop.web]]",
          "kind": "element",
          "target": "shop.web",
          "text": "shop.web",
        },
        {
          "context": "step-notes",
          "full": "[[shop.api]]",
          "kind": "element",
          "target": "shop.api",
          "text": "shop.api",
        },
        {
          "context": "step-source",
          "full": "[[shop.web]]",
          "kind": "element",
          "target": "shop.web",
          "text": "shop.web",
        },
        {
          "context": "step-target",
          "full": "[[shop.api]]",
          "kind": "element",
          "target": "shop.api",
          "text": "shop.api",
        },
        {
          "context": "step-props",
          "full": "create-order",
          "kind": "view",
          "target": "create-order",
          "text": "create-order",
        },
        {
          "context": "step-source",
          "full": "[[shop.api]]",
          "kind": "element",
          "target": "shop.api",
          "text": "shop.api",
        },
        {
          "context": "step-target",
          "full": "[[shop.stock]]",
          "kind": "element",
          "target": "shop.stock",
          "text": "shop.stock",
        },
        {
          "context": "step-source",
          "full": "[[shop.api]]",
          "kind": "element",
          "target": "shop.api",
          "text": "shop.api",
        },
        {
          "context": "step-target",
          "full": "[[shop.payments]]",
          "kind": "element",
          "target": "shop.payments",
          "text": "shop.payments",
        },
        {
          "context": "step-target",
          "full": "[[shop.api]]",
          "kind": "element",
          "target": "shop.api",
          "text": "shop.api",
        },
        {
          "context": "step-source",
          "full": "[[shop.payments]]",
          "kind": "element",
          "target": "shop.payments",
          "text": "shop.payments",
        },
        {
          "context": "step-target",
          "full": "[[shop.api]]",
          "kind": "element",
          "target": "shop.api",
          "text": "shop.api",
        },
        {
          "context": "step-source",
          "full": "[[shop.payments]]",
          "kind": "element",
          "target": "shop.payments",
          "text": "shop.payments",
        },
        {
          "context": "step-source",
          "full": "[[shop.api]]",
          "kind": "element",
          "target": "shop.api",
          "text": "shop.api",
        },
        {
          "context": "step-target",
          "full": "[[shop.web]]",
          "kind": "element",
          "target": "shop.web",
          "text": "shop.web",
        },
      ]
    `)
  })

  it('collects step locations', () => {
    expect(steps()).toMatchInlineSnapshot(`
      [
        {
          "astPath": "/steps@0",
          "heading": "## [[shop.customer]] -> [[shop.web]]: Opens cart",
          "text": "## [[shop.customer]] -> [[shop.web]]: Opens cart

      The customer opens the cart page.

      ### Details

      - the cart is loaded from [[shop.api]]
      - prices are recalculated",
        },
        {
          "astPath": "/steps@1",
          "heading": "## [[shop.web]] -> [[shop.api]]",
          "text": "## [[shop.web]] -> [[shop.api]]

      \`\`\`yaml
      title: POST /orders
      technology: HTTPS
      line: dashed
      navigateTo: create-order
      \`\`\`

      Creates the order in \`pending\` state.

      \`\`\`yaml
      # not properties, just an example payload
      items: 3
      \`\`\`",
        },
        {
          "astPath": "/steps@2/steps@0",
          "heading": "## [[shop.api]] -> [[shop.stock]]: Reserve items",
          "text": "## [[shop.api]] -> [[shop.stock]]: Reserve items",
        },
        {
          "astPath": "/steps@2/steps@1",
          "heading": "## [[shop.api]] -> [[shop.payments]]: Charge card",
          "text": "## [[shop.api]] -> [[shop.payments]]: Charge card",
        },
        {
          "astPath": "/steps@3/branches@0/steps@0",
          "heading": "## [[shop.api]] <- [[shop.payments]]: Declined",
          "text": "## [[shop.api]] <- [[shop.payments]]: Declined

      \`\`\`yaml
      color: red
      \`\`\`",
        },
        {
          "astPath": "/steps@3/branches@1/steps@0",
          "heading": "## [[shop.api]] <- [[shop.payments]]: Approved",
          "text": "## [[shop.api]] <- [[shop.payments]]: Approved",
        },
        {
          "astPath": "/steps@4",
          "heading": "## [[shop.api]] -> [[shop.web]]: Order confirmed",
          "text": "## [[shop.api]] -> [[shop.web]]: Order confirmed",
        },
      ]
    `)
  })
})
