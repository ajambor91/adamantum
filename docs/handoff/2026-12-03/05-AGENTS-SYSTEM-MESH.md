# 05. Agents System and adaptive mesh (long-term vision)

Adamantum is a communication and execution framework. Agents System is a separate project orchestrating agents that create, monitor and maintain applications. Integration is a later demonstration, not a dependency of the first MVP. Authorization to work in Adamantum does not permit changes to the Agents System repository.

## Roles

- Agent as client: invokes operations like any other authenticated participant, within its permission scope.
- Agent as component: a registered service with contracts and capabilities; may perform analysis or AI-based data processing.
- Agent as operator: monitors, diagnoses and initiates tasks; production changes require separate policy and controlled deployment.
- Development/review/testing agents: prepare code, independent review, tests and artifacts; do not automatically receive production access.
- Strategic agents / control plane: planning, priorities, budgets, placement and governance; do not centralize the whole data plane in one process.

```mermaid
flowchart LR
  U[Human operator] --> CP[Control plane / policy]
  CP --> DEV[Development node: Codex / Claude Code]
  CP --> OPS[Operations node: Debian / Proxmox]
  OPS <--> M[Adamantum mesh]
  DEV <--> M
  M <--> E[Edge / cloud / on-prem services]
  DEV --> G[Git + CI + artifact registry]
  G --> ST[Staging and verification]
  ST --> AP[Approval / controlled release]
  AP --> E
  E --> OBS[Deterministic telemetry]
  OBS --> OPS
```

## First demonstration

Two nodes on authorized machines: a development node and an operations node. One simple service, a deterministic alert, a remediation task, an agent-prepared PR, reviewer and tests, human approval, staging and outcome measurement. Do not automate production deployment before stable permission controls and rollback. Start with a test incident in a sandbox, without production data.

Example logical addresses: `agent://development/typescript`, `agent://review/security`, `agent://operations/kubernetes`, `agent://monitoring/production`. These propose an addressing extension, not the current schema. Represent task types as domain operations/payloads in the existing envelope, for example task.request, task.accepted, context.request, context.response, task.progress, review.request, incident.detected, approval.request, task.completed, task.failed, capability.announce. Do not extend the global protocol enum for every domain activity.

Agent discovery uses verified identity, available skills, cost limits, availability and explicit delegation policy. Instead of migrating an AI model, transfer the task, necessary context and restricted credentials to an authorized environment. Nodes join only through explicit enrollment; no free movement through others' networks. Compare agent-to-agent communication standards (for example A2A) and tool access standards (for example MCP) before designing a connector; do not copy them unnecessarily or claim compatibility without tests.

## Scaling and federation

Target: regions and independent trust domains, regional registries, bounded discovery fan-out, private outgoing agent-node connections, placement by resources/latency/data locality/cost. Cloudflare at the edge, on-prem Proxmox/Debian, local GPUs and possible cloud bursting. Do not assume global availability or strong consistency during partitions; define degradation policies, leases, routing to allowed regions and data ownership.

Millions of functions do not mean millions of continuously running LLMs. Metrics, alerts, healthchecks, autoscaling and rules should be deterministic. Activate agents on demand for issues needing analysis. Task/token/time limits, global budget, backpressure, cooldown, deduplication, circuit breakers, bounded delegation and chain depth. Stopping new tasks and emergency credential cutoff must work independently of AI models.

## Autonomy boundaries

Agent messages and logs are untrusted data (prompt injection). Verify structure, identity, permissions and provenance. Minimal context, secrets only through controlled tools, egress allowlist, sandbox, read-only production telemetry and separate service identity. No self-assigned permissions, paid resource creation, disabling tests/monitoring or bypassing approvals. Agents cannot approve their own code. Signed artifacts/provenance, CI, branch protection, audit, canary and rollback; rollback does not always undo data migrations, so require a separate plan. Security policy and autonomy boundary changes require operator approval.

## Evidence criterion

E2E report: detected incident, assignment, actual fix, tests and review, staging, outcome measurement, cost and audit trail. Test node failure, duplicate tasks, wrong diagnosis, budget exhaustion and permission escalation attempts. Expand the mesh only after this. Global scale and commercial advantage are hypotheses, not existing properties.
