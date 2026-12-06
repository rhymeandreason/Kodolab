# Request eval: fixtures

9 requests, 0 failed. $0.2003, 158 s of generation. Validate 100%, replay 100%, any rule fires 89% (a library rule 89%), retried 0%.

## Gaps, by how many labs

### Inert substances (in a container, read by no rule)

- **1** baking-soda: strawberry

### Plain-water pours from a labelled source

none

### Substituted or left out (asked → used)

- **1** apple corer → cork borer: potato-student-gemini
- **1** peel the potato → (left out): potato-student-gemini

### Warning classes

- **3** (7×) scoops N g straight into <id> with a balance on the bench
- **2** (15×) it follows "…" on the tooltip
- **1** (1×) a bare jar holds baking-soda
- **1** (1×) mentions temperature, but temperature changes nothing on this bench yet
- **1** (1×) N g of salt is N trips of <id>
- **1** (1×) names <b>…</b>, a prop id
- **1** (1×) says "…", but the balance reads to N g
- **1** (1×) says N minutes, but mixWait stands for N s, wait stands for N s
- **1** (1×) the lab waits, but no reaction rule runs anywhere on this bench

### Declared substances

- **1** acetate
- **1** vinegar

### Declared rules

- **1** fizz

### Library rules that fired

- **6** osmosis
- **4** dissolve
- **1** catalase
- **1** lather
- **1** lysis
- **1** mash
- **1** precipitate

## Labs

| Request | Bucket | Inventory row | Valid | Runs | Rules fired | Inert | Water pours | Substitutes | Warnings | $ | Planted: outcome text |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [catalase-yeast](../../catalase-yeast/) | - | - | yes | yes | catalase |  |  |  | 4 | 0.027 |  |
| [days-demo](../../days-demo/) | - | - | yes | yes | none |  |  |  | 1 |  |  |
| [osmosis-gemini](../../osmosis-gemini/) | - | - | yes | yes | osmosis 84% |  |  |  | 13 | 0.0392 |  |
| [osmosis-sonnet](../../osmosis-sonnet/) | - | - | yes | yes | osmosis |  |  |  | 0 |  |  |
| [potato-simple-gemini](../../potato-simple-gemini/) | core | Potato cores | yes | yes | dissolve, osmosis 59% |  |  |  | 2 | 0.0427 |  |
| [potato-student-edit-scoop](../../potato-student-edit-scoop/) | core | Potato cores | yes | yes | dissolve, osmosis 74% |  |  |  | 4 | 0.0485 |  |
| [potato-student-gemini](../../potato-student-gemini/) | core | Potato cores | yes | yes | dissolve, osmosis 74% |  |  | apple corer; peel the potato | 0 | 0.0429 |  |
| [salt-fizz](../../salt-fizz/) | - | - | yes | yes | dissolve, osmosis, fizz* |  |  |  | 2 |  |  |
| [strawberry](../../strawberry/) | - | - | yes | yes | mash, lysis, precipitate, lather | baking-soda |  |  | 3 |  |  |

`*` a declared rule. A rule short of 100% had not finished when the lab ended. Open a lab at `/demos/lab/gen/run.html?lab=<lab>`.
