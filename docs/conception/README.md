# Conception

Analysis and design of **Mini E-Commerce**, done before implementation.

| # | Document | Content |
|---|---|---|
| 1 | [Overview](01-overview.md) | Context, goals, scope, actors |
| 2 | [Use cases](02-use-cases.md) | Use case diagram and descriptions |
| 3 | [User stories](03-user-stories.md) | User stories with acceptance criteria |
| 4 | [Business rules](04-business-rules.md) | Rules the system must enforce |
| 5 | [Data model](05-data-model.md) | ERD, tables, constraints |
| 6 | [API contract](06-api-contract.md) | REST endpoints, payloads, error codes |
| 7 | [Frontend pages](07-frontend-pages.md) | Routes, pages, access control |
| 8 | [Architecture](08-architecture.md) | C4 diagrams (context, containers, backend components), roles and permissions, CI/CD, monitoring, checkout sequence |
| 9 | [Design decisions](09-decisions.md) | Choices made and why |

## Folder structure

```
conception/
├── README.md            ← this index
├── 01-overview.md ... 09-decisions.md
├── diagrams/            ← diagram sources: PlantUML (.puml) for UML, Mermaid (.mmd) for the rest
└── images/              ← exported diagrams (.png for docs, .svg for slides)
```

## Updating a diagram

Sources in `diagrams/` are the single source of truth; images in `images/` are exports.

| Diagram | Tool | Preview online |
|---|---|---|
| Use cases | PlantUML (`.puml`) | <https://www.plantuml.com/plantuml> |
| ERD, C4 diagrams, CI/CD, checkout sequence | Mermaid (`.mmd`) | <https://mermaid.live> |

Regenerate from this folder:

```bash
# PlantUML (needs Java + plantuml.jar, or the VS Code "PlantUML" extension)
java -jar plantuml.jar -tpng -o ../images diagrams/use-cases.puml
java -jar plantuml.jar -tsvg -o ../images diagrams/use-cases.puml

# Mermaid
npx -p @mermaid-js/mermaid-cli mmdc -i diagrams/erd.mmd -o images/erd.png -b white -s 2
npx -p @mermaid-js/mermaid-cli mmdc -i diagrams/erd.mmd -o images/erd.svg -b white
```
