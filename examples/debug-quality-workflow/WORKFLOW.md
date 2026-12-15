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

Require a successful build, passing tests and live evidence for the critical path and error states. If a check fails, report the failed run with its evidence. Record loss with `flow_rsi` and follow its decision.
