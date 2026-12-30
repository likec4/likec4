# LikeC4

The language of LikeC4: what we call the parts of an architecture model, its views, and the changes to both.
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

### Docs

**Doc**:
A markdown file that belongs to a project and can link to its elements and views. Its id is the path in the project.
_Avoid_: Document (in the language server and the API that is a LikeC4 source file)

**Mention**:
A link from a doc to an element or a view, seen from their side: "mentioned in docs".
_Avoid_: Backlink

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
