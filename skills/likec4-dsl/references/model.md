# Model (LikeC4 DSL)

The `model` block defines the logical architecture: elements (systems, containers, components, actors) organized in a hierarchy, with relationships between them. Views project from this model.

**Key rules:**

- Elements MUST have a kind (from specification) and an identifier unique within their parent.
- Relationships cannot exist directly between parent and child — move them outside the parent element.
- `this` and `it` are aliases for the current element inside a nested relationship.
- Cross-file references require the full FQN (e.g. `cloud.backend.api`); short names are file-scoped.
- `extend FQN { }` adds tags, metadata, and links to an existing element without redefining it. It can also set `description`, `summary` and `technology`, only when the element does not define them (otherwise it is a validation error).

## Syntax

```likec4
model {
  // Elements — top-level elements are global, referenceable by ID anywhere in the project
  IDENTIFIER = KIND                         // no title, no body (title defaults to identifier)
  IDENTIFIER = KIND "title"                 // with title, without body
  KIND IDENTIFIER "title"                   // alternative: kind before identifier

  IDENTIFIER = KIND {
    TAGS                                    // optional, must come first if present
    PROPERTIES                              // optional, must come before nested elements/relationships

    IDENTIFIER = KIND "Child Title" { ... } // nested element (unlimited depth)
    KIND IDENTIFIER "Child Title"           // nested, kind-first syntax

    // Relationships inside element body (current element is implicitly SOURCE)
    SOURCE -> TARGET                        // explicit, both sides named
    -> TARGET "title"                       // implicit source (current element)
    -> TARGET "title" { TAGS; PROPERTIES }
    <-> TARGET "title"                      // bidirectional relationship
    -[REL_KIND]-> TARGET "title"            // typed directed relationship
    -[REL_KIND]<-> TARGET "title"           // typed bidirectional relationship
    .REL_KIND TARGET "title"                // alternative typed syntax
    SOURCE -> it                            // TARGET = current element (alias)
    this -> TARGET                          // SOURCE = current element (alias)
  }

  // Top-level relationships (outside element body): SOURCE is required
  SOURCE -> TARGET "title"
  SOURCE <-> TARGET "title"
  SOURCE -> TARGET "title" { TAGS; PROPERTIES }
  SOURCE -[REL_KIND]-> TARGET
  SOURCE -[REL_KIND]<-> TARGET
  SOURCE .REL_KIND TARGET

  // Extend existing element (by FQN, from any file)
  extend FQN {
    TAGS                                    // additional tags to apply
    PROPERTIES                              // `metadata`, `link`; `description`, `summary`, `technology` only if the element has none
    NESTED_ELEMENTS | RELATIONSHIPS         // additional children or edges
  }

  // Extend existing relationship — matcher contract:
  // 1) SOURCE and TARGET always required.
  // 2) Include KIND when extending a typed relationship.
  // 3) Include TITLE when extending a titled relationship.
  // Omitting KIND is WRONG (not merely ambiguous) when a typed relation exists.
  // Omitting TITLE is WRONG when the matched relation is titled.
  extend SOURCE -> TARGET { TAGS; PROPERTIES }                  // untitled directed relationship
  extend SOURCE -> TARGET "title" { TAGS; PROPERTIES }          // titled directed relationship
  extend SOURCE <-> TARGET { TAGS; PROPERTIES }                 // untitled bidirectional relationship
  extend SOURCE <-> TARGET "title" { TAGS; PROPERTIES }         // titled bidirectional relationship
  extend SOURCE -[REL_KIND]-> TARGET "title" { TAGS; PROPERTIES } // typed titled relationship
  extend SOURCE -[REL_KIND]<-> TARGET "title" { TAGS; PROPERTIES } // typed titled bidirectional
}
```

## Full Example

```likec4
model {
  customer = actor {
    title "Customer"
    summary "Consumes Cloud Services"
    description """
      User with **active** subscription
      ... detailed description
    """
  }

  cloud = system "Cloud" {
    ui = container "Frontend" {
      technology "React"
      style { shape browser }
      metadata { version "1.0.0"; owners ["Name 1", "Name 2"] }
      link https://github.com/likec4/likec4 "Repository"
      link ../relative/adr1.md

      dashboard = app "Dashboard" { icon tech:react }
    }
    backend = container "Backend" {
      api = service "API" {
        #critical
        -[sql]-> db "reads/writes"
      }
      db = database "DB" {
        style { icon tech:postgresql; shape storage }
      }
    }
    ui.dashboard -> backend.api { title "calls"; technology "HTTPS" }
  }

  customer -> cloud.ui.dashboard "browses" {
    metadata { protocol "HTTPS" }
  }
}
```

## Element Properties

| Property        | Values                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------ |
| **title**       | String, single line                                                                        |
| **description** | String, prefer Markdown; link other elements with `[[fqn]]`. If > 150 chars, add `summary` |
| **summary**     | String, max 150 characters                                                                 |
| **technology**  | String, no multi-line                                                                      |
| **style**       | `style { ... }` — see `references/style-tokens-colors.md`                                  |
| **icon**        | Shortcut for `style { icon ... }`, takes precedence over the style block                   |
| **metadata**    | `metadata { KEY VALUE }` — key is identifier format; value is string or array of strings   |
| **link**        | `link URL "Optional title"` — repeatable; URL can be relative to the document              |

Elements have no `navigateTo` property. To set where a click on an element navigates, override it in a view: `include api with { navigateTo detail }`.

## Relationship Properties

`title`, `description`, `technology`, `metadata`, `style`, `link`, `navigateTo`

## Element Links in Markdown

Markdown values (`'''…'''` / `"""…"""`) can link to elements and views of the current project:

```likec4
model {
  cloud = system 'Cloud' {
    ui = container 'Web UI'
    api = container 'API' {
      summary '''
        Serves [[cloud.ui]]
      '''
    }
    ui -> api 'calls' {
      description '''
        Requests go to [[cloud.api|the API]], see [[view:index]].
        Not a link: \\[[cloud.api]] and `[[cloud.api]]`
      '''
    }
  }
}
```

- `[[fqn]]` renders the element title, `[[fqn|Label]]` a custom label, `[[view:id]]` the view title. In the diagram, links open the element details or navigate to the view.
- Works in every Markdown value: element, deployment, relationship and view `description`, `summary`, `title`, `technology`, `notes`, metadata values. Plain `'…'` strings and code (inline or fenced) are not scanned.
- FQN is absolute and resolved in the current project only: `[[cloud.backend.api]]`, never `[[api]]` or `[[this]]`. Imported elements are not supported.
- Escaping follows DSL strings: literal `[[` is `\\[[`; in a Markdown table cell write the separator as `\\|`, e.g. `[[cloud.api\\|API]]`.
- Unknown element, unknown view, or unknown `prefix:` is a **warning**: the model still builds and `likec4 validate` stays valid unless `--max-warnings` is given. In the editor, `[[` triggers completion and Go to Definition jumps to the target.
- Prefer `[[fqn]]` over repeating element names in descriptions; link only elements that exist.

## Extend Patterns

```likec4
// Add metadata and a link to an existing element from another file:
extend cloud.backend.api {
  metadata { team "platform"; criticality "high" }
  link ./adr-002.md "Scaling decision"
}

// Extend an untyped relationship:
extend cloud.ui.dashboard -> cloud.backend.api {
  metadata { sla "99.9%" }
}

// Extend a typed relationship — include KIND to avoid ambiguous match:
extend cloud.ui.dashboard -[http]-> cloud.backend.api "calls" {
  metadata { sla "99.9%" }
}

// Wrong: if a typed relationship exists, this silently targets the wrong relation
// extend cloud.ui.dashboard -> cloud.backend.api "calls" { ... }
```
