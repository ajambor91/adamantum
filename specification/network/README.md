# Network Definition — design draft

Status: static metadata foundation implemented in core/network, 2026-12-04. NetworkDefinition validates bounded plain-object logical/deployment manifests, static discovery returns immutable admitted declarations, and NetworkConfigProvider projects minimal per-instance metadata. This does not open transports, instantiate providers or authenticate discovered instances. Existing ConfigProvider/dispatch behavior is unchanged; runtime consumption of projected inbound/outbound policy remains N2. Text JSON input is rejected until duplicate-aware parsing is implemented. See ADR-013 in [the decision log](../../docs/04-decisions.md) and the [implementation plan](../../docs/plans/2026-12-04-network-security.md).

## Three architectural levels

| Level | Owns | Does not own |
|---|---|---|
| Component Architecture | AbstractComponent/Service, local CommunicationManager, DependencyResolver/Scope, contracts/clients, factory/dispatcher and injected adapters | Global environment knowledge or physical placement decisions in business handlers |
| Logical Network Architecture | Components, roles, logical addresses, allowed edges, operation contracts/policies, resource dependencies, trust domains and delivery requirements | Socket handles, credentials, platform SDK objects or fixed host assumptions |
| Physical Deployment Architecture | Instance placement, process/container/Worker/DO identity, predeclared transport bindings and physical endpoints | Permission grants or changes to domain logic |

A local application, modular monolith, multiple routers, microservices, event-driven or hybrid system uses the same component contracts. Deployment changes need not change business code. Supported capabilities still constrain configurations: future event/queue profiles must not be advertised by current request/reply adapters.

```mermaid
flowchart TD
  L[Logical NetworkDefinition] --> P[Per-instance projection]
  D[Physical deployment bindings] --> P
  P --> A[Component A: local Core and scoped clients]
  P --> B[Component B: local Core and scoped clients]
  A <-->|Configured transport| B
```

This is a planned projection flow, without a required central runtime server.

## Proposed model and responsibilities

| Contract/class | Responsibility |
|---|---|
| NetworkManifest / NetworkDefinition | Serializable logical input / validated immutable domain model. Separate files; no live bindings. |
| NetworkConfigProvider | Owns one validated versioned snapshot and projects a selected instance's local view. No global mutable singleton. |
| NetworkTopology | Derived communication adjacency and construction DAG; communication cycles allowed only with bounded execution policy. |
| NetworkRegistry | Indexed immutable snapshot, instantiated locally where useful. Not a mandatory service or authority granting permissions. |
| ComponentDefinition | Logical ID, roles, addresses, owned operation definitions and declared resource/client dependency requirements. |
| ComponentInstance | Unique instance ID and reference to a logical component, trust domain and deployment binding. Several instances may share one logical address. |
| ComponentAddress | Validated logical address, independent of physical endpoint and instance ID. Use current addressing rules initially; do not silently add agent:// or new wire types. |
| ComponentRole | Domain runtime constants with derived types; a role documents responsibilities and grants no access by itself. |
| ConnectionDefinition | Exact source/target operation/version relationship, policy reference and required capabilities. No wildcard allow by default. |
| NetworkPolicy / TrustDomain | Trusted communication/security constraints and trust membership references. Identity claims never establish membership by themselves. |
| TransportBinding / DeploymentBinding | Predeclared adapter capability/profile reference / separate operator-owned physical placement and endpoint references. |
| TopologyValidator | Bounded structural and cross-reference validation, uniqueness, DAG and policy consistency. |
| AbstractComponentDiscovery / StaticComponentDiscovery | Strategy returning instance metadata snapshots. Initial static implementation only; discovery never grants permissions. |

These are responsibilities, not a requirement to create every class immediately. Add classes with behavior; DTOs may be interfaces. Small related contracts may be grouped only when inseparable. Keep runtime constants per domain, exceptions specialized, indexes re-export-only and internal imports direct.

## Manifest separation

A logical manifest carries network ID/version, component definitions and addresses, operation ownership/contracts, construction resources, allowed connection edges, policy IDs and public trust references. It contains neither secrets nor private keys, live dependencies, SDK objects or credentials. Public trust references are identifiers, not permission to fetch arbitrary key URLs.

A separate deployment manifest maps instance IDs to logical components and deployment groups/platform adapter IDs. Transport bindings map approved logical targets to instance IDs and operator-approved endpoint references. Endpoint resolution and credential retrieval occur only in trusted adapter configuration/Env. Sensitive physical endpoints need not be public; a shared logical manifest can expose binding IDs alone.

Logical identity is stable across instance restarts. Instance identity identifies one admitted replica. A socket/URL identifies a channel endpoint, not an authorized logical component. Authenticated peer evidence must match configured component/instance/trust-domain membership before protected dispatch.

## Local projection contract

`NetworkConfigProvider.project(instanceId)` is planned to return a frozen `ComponentNetworkConfig` with:

- Own identity, logical addresses, admitted instance identity, local limits and configuration version.
- Owned inbound operation policies, schemas by registered contract ID, permitted callers and operation-scoped dependency declarations.
- Explicit outbound operation routes/contracts and narrowed policies; only referenced targets, transport bindings and capability requirements.
- Relevant trust/verification policy references, not private keys or the full global registry.
- Construction resource descriptors required by that instance; actual providers/bindings are supplied separately by its composition root.

Separate inbound operation declarations from outbound routing metadata. Do not copy every receiver's dependencies into every caller, or manufacture broad policies simply to satisfy the old global configuration shape. Preserve one authoritative operation declaration; projections are derived, not independently editable policy sources. Receiver policy remains authoritative even if sender configuration is stale. Version mismatches fail closed where compatibility is unproven.

Current ConfigProvider validates component/caller references and expects a nonempty operation set; current CommunicationManager also resolves outbound policy through OperationRegistry. Therefore a local projection cannot simply delete unrelated components/operations. Increment N2 must introduce explicit local inbound/outbound views and a compatibility boundary. Existing constructors and manifests remain supported; any necessary public change requires versioning and migration tests. An ingress-only component must not receive fake operations to satisfy validation. Handlers never receive ComponentNetworkConfig itself.

The runtime continues using existing MessageDispatcher/ServiceDispatcher and dependency resolution. Logical `policy.binding` retains its existing component meaning in the compatibility path. An instance-selection transport facade maps that local logical binding to approved physical instances; it does not put endpoint URLs into envelopes or make instance IDs new business operation identities.

## Validation and resolution rules

1. Parse bounded plain data before constructing models; reject unknown keys, duplicate logical IDs/addresses/instance IDs/operation keys, unknown references and invalid capability/profile combinations. Secret-bearing fields are not accepted in logical manifests. Duplicate source JSON keys require a strict parser if loading text; ordinary JSON.parse cannot prove their absence.
2. Validate every operation owner, declared resource binding, allowed caller and explicit edge. Edges narrow policy; they cannot add access absent at the receiver. Enforce scope per dependency and existing named operations.
3. Validate construction dependencies as a DAG. Keep allowed communication edges separate; cyclic edges retain the global hop/deadline budget. Do not eagerly connect every component pair.
4. Check deployment/transport capability requirements before opening resources. The initial local profile accepts only implemented in-memory/loopback HTTP/WS profiles. Protected or multi-host configurations remain unsupported until their security gates pass.
5. For N1, static discovery returns a copied immutable admitted instance snapshot. Missing/ambiguous targets fail explicitly; no dynamic enrollment, trust changes, automatic retries or load-balancing guarantees. Instance selection/balancing is a later replaceable strategy.
6. Later discovery must validate admission evidence, version/lease/expiry and bounded results. Snapshot refresh cannot mutate an active request's context, expand scope or remove mandatory verification. Discovery outage does not broaden trust. Federation requires a separate admission/trust ADR.

## Worked projection scenario

A logical `service://catalog` with instances `catalog-1` and `catalog-2` has one `catalog.read@1` contract. `service://checkout` may call only that operation. One-process placement maps checkout's catalog binding to a local dispatcher; HTTP placement maps the same binding to an admitted catalog instance's loopback receiver; WS placement maps it to a configured peer. Business code keeps `deps.catalog.request(input)`.

Checkout's view contains its own operations/resources, the catalog.read outbound contract and relevant peer/policy references. It contains neither catalog's private DB provider nor unrelated reporting/administration routes. Each catalog replica receives its own inbound policy and DB dependency declaration. A configured caller endpoint or, later, authenticated channel establishes checkout identity. JSON source, role or discovered URL cannot do so.

## Acceptance gate for implementation

N1 must test copied/frozen snapshots; duplicate/unknown references; construction cycles versus allowed communication cycles; multiple physical instances for one logical address; missing/unsupported capability/profile; absent/ambiguous target and unknown instance lookups. N2 adds minimal-view non-disclosure, zero-inbound components, preservation of existing API and schemas, receiver rechecks and the same handlers over different placements. Static metadata alone does not demonstrate working network routing or production security.


## Implemented static metadata API

Run `npm run example:network` for the [executable metadata example](../../examples/network-definition.mjs). Construct `new NetworkDefinition(logical, physical)` for validated immutable snapshots; use NetworkRegistry for checked lookups, NetworkTopology for construction order/outgoing edges, StaticComponentDiscovery for instance snapshots, or `new NetworkConfigProvider(logical, physical).project(instanceId)` for a minimal view. These are local objects, without network infrastructure.

The logical object requires id, configuration version, trustDomains, components and connections. Each component explicitly supplies id/address/role/trustDomain/dependencies/resources/operations; each connection identifies source, target, operation/version and local-public-v1 profile. Deployment input explicitly supplies deployments (process platform), instances, transport binding descriptors and per-source-instance connection routes. Memory/HTTP/WebSocket are descriptors for existing local adapters; endpointRef is an opaque trusted-root lookup ID, never a URL or live binding. Every outgoing edge of a declared instance requires one explicit route. No automatic replica selection/retry occurs; uniqueInstance rejects zero/multiple candidates.

Configuration version identifies a snapshot revision; it does not select a wire protocol. Roles and declared trust domains do not establish verified identity. An address is validated syntactically; this metadata does not make an otherwise unsupported dispatcher/address kind executable. Declaration of an operation is not its business schema or authorization policy. Registry/discovery do not enroll peers or publish routes.

Projection retains the selected component's own declarations and direct inbound/outbound references, includes only relevant peer identity metadata and selected target/binding descriptors, and omits peers' private resources/operations and unrelated topology. It is not accepted as a legacy FrameworkConfig: callers must not feed it into ConfigProvider or infer policy/provider setup. N2 will implement that compatibility boundary with independent receiver enforcement. tests/network.test.mjs covers these boundaries plus invalid references/duplicates/cycles/capabilities/unknown fields/collection limits and snapshot isolation; compile-time tests enforce readonly/private peer shape.
