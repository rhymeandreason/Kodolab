# Request eval: 2026-12-05

3 requests, 0 failed. $0.1448, 111 s of generation. Validate 67%, replay 100%, page 67%, any rule fires 67% (a library rule 33%), retried 67%.

## Gaps, by how many labs

### Inert substances (in a container, read by no rule)

- **1** aspirin-high (declared): carlos-aspirin-seeds
- **1** aspirin-low (declared): carlos-aspirin-seeds
- **1** aspirin-powder (declared): carlos-aspirin-seeds

### Plain-water pours from a labelled source

none

### Substituted or left out (asked → used)

- **1** 3 zip-top bags or shallow dishes → zip-top bags (bag): carlos-aspirin-seeds
- **1** cups for solutions → beakers (beaker): carlos-aspirin-seeds
- **1** dropper bottle of amylase → 50 mL beaker: fatima-amylase-saliva
- **1** dropper bottle of water → 50 mL beaker: fatima-amylase-saliva
- **1** radish seeds → pea seeds (pea): carlos-aspirin-seeds
- **1** spoon and bowl for crushing → powder jar (jar) and scoop (scoop): carlos-aspirin-seeds
- **1** spot plate → microcentrifuge tubes in a rack: fatima-amylase-saliva

### Warning classes

- **2** (7×) names <b>…</b>, a prop id
- **1** (1×) says "…", but the balance reads to N g
- **1** (1×) the lab waits, but no reaction rule runs anywhere on this bench

### Declared substances

- **1** amylase-sol
- **1** aspirin-high
- **1** aspirin-low
- **1** aspirin-powder
- **1** digested-mix
- **1** iodine-sol
- **1** starch-iodine
- **1** starch-sol

### Declared rules

- **1** digest
- **1** iodine-negative
- **1** iodine-positive

### Library rules that fired

- **1** osmosis

## Labs

| Request | Bucket | Inventory row | Valid | Runs | Rules fired | Inert | Water pours | Substitutes | Warnings | $ | Planted: outcome text |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [carlos-aspirin-seeds](../../eval/2026-12-05/carlos-aspirin-seeds/) | core | Seed germination | yes, retried | yes, page | none | aspirin-powder, aspirin-low, aspirin-high |  | 3 zip-top bags or shallow dishes; cups for solutions; radish seeds; spoon and bowl for crushing | 7 | 0.0511 |  |
| [edit-osmosis-gemini-felix-salt](../../eval/2026-12-05/edit-osmosis-gemini-felix-salt/) | edit | osmosis-gemini | yes | yes, page | osmosis 84% |  |  |  | 2 | 0.0433 |  |
| [fatima-amylase-saliva](../../eval/2026-12-05/fatima-amylase-saliva/) | variation | Amylase and starch | no (5), retried | page errors | digest*, iodine-positive*, iodine-negative* |  |  | spot plate; dropper bottle of amylase; dropper bottle of water | 0 | 0.0504 |  |

`*` a declared rule. A rule short of 100% had not finished when the lab ended. Open a lab at `/demos/lab/gen/run.html?lab=<lab>`.
