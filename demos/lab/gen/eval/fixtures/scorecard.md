# Request eval: fixtures

18 requests, 0 failed. $0.258, 193 s of generation. Validate 100%, replay 100%, page 100%, any rule fires 94% (a library rule 89%), retried 0%.

## Gaps, by how many labs

### Inert substances (in a container, read by no rule)

- **1** baking-soda: strawberry
- **1** juice: verbs-sampler
- **1** lactose-0.4M: yeast-sugars
- **1** lactose-0.5M: yeast-balloons

### Plain-water pours from a labelled source

none

### Substituted or left out (asked → used)

- **1** apple corer → cork borer: potato-student-gemini
- **1** knife → scalpel: luis-potato-boiled-gemini
- **1** peel the potato → (left out): potato-student-gemini
- **1** pot of boiling water → beaker of water on hot plate: luis-potato-boiled-gemini

### Warning classes

- **3** (7×) scoops N g straight into <id> with a balance on the bench
- **2** (15×) it follows "…" on the tooltip
- **1** (1×) <id> is an id
- **1** (1×) a bare jar holds baking-soda
- **1** (1×) mentions temperature, but no reaction on this bench depends on it
- **1** (1×) N g of salt is N trips of <id>
- **1** (1×) names <b>…</b>, a prop id
- **1** (1×) says "…", but the balance reads to N g
- **1** (1×) says boil, but the tissue never sits in anything past N °C
- **1** (1×) says N minutes, but mixWait stands for N s, wait stands for N s
- **1** (1×) the lab waits, but no reaction rule runs anywhere on this bench

### Declared substances

none

### Declared rules

- **1** rises

### Library rules that fired

- **7** osmosis
- **5** dissolve
- **3** fizz
- **2** catalase
- **2** ferment
- **2** lysis
- **1** amylase
- **1** benedicts
- **1** biuret
- **1** indicator
- **1** iodine
- **1** lather
- **1** mash
- **1** precipitate
- **1** scald
- **1** shell
- **1** sudan
- **1** swell

## Labs

| Request | Bucket | Inventory row | Valid | Runs | Rules fired | Inert | Water pours | Substitutes | Warnings | $ | Planted: outcome text |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [cabbage-ph](../../cabbage-ph/) | - | - | yes | yes | dissolve, fizz, indicator |  |  |  | 0 |  |  |
| [catalase-temperature](../../catalase-temperature/) | variation | Catalase: temperature, pH, amount | yes | yes | catalase |  |  |  | 0 |  |  |
| [catalase-temperature-test](../../catalase-temperature-test/) | variation | Catalase: temperature, pH, amount | yes | yes | rises* |  |  |  | 0 |  |  |
| [catalase-yeast](../../catalase-yeast/) | - | - | yes | yes | catalase 99% |  |  |  | 4 | 0.027 |  |
| [days-demo](../../days-demo/) | - | - | yes | yes | none |  |  |  | 1 |  |  |
| [egg-osmosis](../../egg-osmosis/) | - | - | yes | yes | shell, fizz, swell |  |  |  | 0 |  |  |
| [food-tests](../../food-tests/) | - | - | yes | yes | amylase, iodine, biuret, benedicts 99%, sudan |  |  |  | 0 |  |  |
| [luis-potato-boiled-gemini](../../luis-potato-boiled-gemini/) | variation | Potato cores | yes | yes | scald, osmosis 89% |  |  | knife; pot of boiling water | 2 | 0.0577 |  |
| [osmosis-gemini](../../osmosis-gemini/) | - | - | yes | yes | osmosis 84% |  |  |  | 13 | 0.0392 |  |
| [osmosis-sonnet](../../osmosis-sonnet/) | - | - | yes | yes | osmosis |  |  |  | 0 |  |  |
| [potato-simple-gemini](../../potato-simple-gemini/) | core | Potato cores | yes | yes | dissolve, osmosis 59% |  |  |  | 2 | 0.0427 |  |
| [potato-student-edit-scoop](../../potato-student-edit-scoop/) | core | Potato cores | yes | yes | dissolve, osmosis 74% |  |  |  | 4 | 0.0485 |  |
| [potato-student-gemini](../../potato-student-gemini/) | core | Potato cores | yes | yes | dissolve, osmosis 74% |  |  | apple corer; peel the potato | 0 | 0.0429 |  |
| [salt-fizz](../../salt-fizz/) | - | - | yes | yes | dissolve, fizz, osmosis |  |  |  | 2 |  |  |
| [strawberry](../../strawberry/) | - | - | yes | yes | mash, lysis, precipitate, lather | baking-soda |  |  | 3 |  |  |
| [verbs-sampler](../../verbs-sampler/) | - | - | yes | yes | lysis, lather 0% | juice |  |  | 0 |  |  |
| [yeast-balloons](../../yeast-balloons/) | - | - | yes | yes, page | ferment 13% | lactose-0.5M |  |  | 0 |  |  |
| [yeast-sugars](../../yeast-sugars/) | - | - | yes | yes | ferment 11% | lactose-0.4M |  |  | 0 |  |  |

`*` a declared rule. A rule short of 100% had not finished when the lab ended. Open a lab at `/demos/lab/gen/run.html?lab=<lab>`.
