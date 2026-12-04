import type { ResolvedDependencies } from '../../core/dependencies/DependencySpec.js';
import { DependencyToken,databaseToken } from '../../core/index.js';
const token = new DependencyToken('text.v1', (value): value is string => typeof value === 'string', value => value);
const spec = { db: databaseToken, text: token };
declare const deps: ResolvedDependencies<typeof spec>;
const text: string = deps.text;
void text;
// @ts-expect-error unknown alias must never compile
void deps.unknown;
// @ts-expect-error dependency type must remain correlated with its token
const wrong: number = deps.text;
void wrong;

void spec;

import type { OperationClient } from '../../core/communication/OperationClient.js';
declare const client: OperationClient<{ readonly id: string }, { readonly name: string }>;
// @ts-expect-error input type comes from a concrete operation contract
void client.request({ wrong: true });
void client.request({id:'one'}).then(result => {
  const name: string = result.name;
  void name;
  // @ts-expect-error output shape must not be a caller-selected assertion
  const invalid: number = result.name;
  void invalid;
});

import type { ComponentNetworkConfig } from '../../core/network/contracts/ComponentNetworkConfig.js';
declare const localNetwork: ComponentNetworkConfig;
// @ts-expect-error a local projection is immutable
localNetwork.component.id = 'changed';
// @ts-expect-error peer metadata never exposes another component's private resources
void localNetwork.peers[0]!.resources;
