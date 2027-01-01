# LikeC4

The language of LikeC4: what we call the parts of an architecture model, its views, the changes to both,
and the projects they are kept in.
Use these words in code, docs, UI texts and commits.

## Language

### Model and views

**Element**:
A part of the architecture described in the model, such as a system, a service or a person.
_Avoid_: Node (that is its picture in a view)

**Relationship**:
A directed connection between two elements of the model.
_Avoid_: Edge (that is its picture in a view)

**Deployment node**:
A place in the deployment model where elements run, such as a zone, a cluster or a virtual machine.
_Avoid_: Node (always write "deployment node" in full)

**Deployed instance**:
An element placed in a deployment node.

**Scoped view**:
A view defined for one element (`view of`). For anything else say which scope it is, such as "search scope".

**Node**:
The picture of an element, a deployment node or a deployed instance in one view.
Removing a node from a view does not remove anything from the model.
_Avoid_: Element, when only the view changed

**Compound**:
A node with other nodes drawn inside it. A node without them is a **leaf**.
_Avoid_: Container (a kind of element in C4), boundary

**Edge**:
The line between two nodes of a view. One edge can stand for several relationships; in a dynamic view an edge is a step.
_Avoid_: Relationship, when only the view changed

### Layout

**Auto layout**:
The layout LikeC4 calculates for a view from the current sources.
In the UI the switch between two layouts calls it "Latest".
_Avoid_: Latest auto

**Manual layout**:
The layout of a view that a person arranged and saved. LikeC4 applies the changes of the model that do not affect it,
and reports the rest as drifts.
_Avoid_: Snapshot (that is a state of an XState actor, or a commit published to LikeC4 Cloud)

**Drift**:
A difference between the manual layout and the auto layout of a view that LikeC4 cannot apply on its own.
A changed color is applied and is not a drift; an added node is.
_Avoid_: Diff

**Compare layouts**:
Looking at the manual layout of a view against its auto layout, to see and resolve drifts.
Always say "layouts": "compare" alone means comparing with a diff.

### Planned changes

**Diff**:
A named, planned change of the model. The model stays as it is until the diff is applied.
_Avoid_: Drift

**Compare diff**:
Looking at the model before and after a diff: as-is, changes, to-be. "Compare model" is also fine.

### Projects

**Project**:
A folder with a config file (`likec4.config.*` or `.likec4rc`), everything below it and its include paths.
One project gives one model.
_Avoid_: Workspace (that is the folder opened in the editor or given to the CLI, it may hold several projects)

**Default project**:
The project of the documents that no project has in its folder or include paths. It has no config file.

**Nested project**:
A project in the folder of another project. Its documents are not documents of the project around it.

**Include path**:
An additional folder the project takes documents from (`include.paths` in the config), usually outside of its own folder.
Several projects may have the same include path.

**Include**:
A project includes a document when the document is part of its model: it is in the project folder (but not
in a nested project) or in an include path, and no `exclude` pattern of the config or of the editor settings matches it.
Several projects may include the same document.
_Avoid_: "belongs to", "owned by" (that is the owner)

**Owner**:
The project a document is linked in: the references in it are resolved among the elements of this project.
A document has exactly one owner, also when several projects include it, and when none does.

**Excluded document**:
A document that no project includes. It is not validated and is part of no model.

**Dependency**:
A project whose elements another project uses in its model, with `import { … } from 'name'` in a document.
It stays a project of its own: its model and its views are not changed by the import.
_Avoid_: Import (that is the statement in a document, and what it brings into the document)

**Dependency name**:
The name a project gives to a dependency, in `dependencies` of its config. A project of the workspace can also be
imported by its own name, without an entry in `dependencies`. When both exist, the dependency name is taken.
