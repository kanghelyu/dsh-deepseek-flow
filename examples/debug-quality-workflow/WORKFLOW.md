# Debug and verify

## Routing gate

Use the current Session to verify a working implementation. Start each reached step with `flow_progress(status=running)` and follow its STEP.md. Report the outcome before continuing.

<!-- deepseek-flow:structure:start -->
## Execution order

1. [Input](01-input/STEP.md)
2. [Plan](02-plan/STEP.md)
3. [Build](03-build/STEP.md)
4. [Debug](04-debug/STEP.md)
5. [Quality](05-quality/STEP.md)
6. [Output](06-output/STEP.md)
<!-- deepseek-flow:structure:end -->

## Benchmark gate

Require a successful build, passing tests and live evidence for the critical path and error states. If a check fails, report the failed run with its evidence. Run the workflow once and deliver the result; record loss, passed and evidence with one `flow_rsi` call, then prepare exactly one next-run candidate with `flow_put(candidate=true)` when `nextCall` asks for it. Never rerun or execute the candidate in the same invocation.
