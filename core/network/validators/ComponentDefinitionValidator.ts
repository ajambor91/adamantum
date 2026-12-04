import { strings } from '../../config/configurationHelpers.js';
import { address, exactKeys, identifier, jsonObject, positiveInteger } from '../../protocol/validators/validationHelpers.js';
import { ComponentRole } from '../constants/ComponentRole.js';
import type { ComponentDefinition } from '../contracts/ComponentDefinition.js';
import { array, choice, unique } from './networkValidation.js';
export class ComponentDefinitionValidator {
    parse(input: unknown): ComponentDefinition {
        const value = jsonObject(input);
        exactKeys(value, ['id', 'address', 'role', 'trustDomain', 'dependencies', 'resources', 'operations']);
        const operations = array(value.operations, 'operations').map(input => {
            const op = jsonObject(input);
            exactKeys(op, ['operation', 'version']);
            return Object.freeze({ operation: identifier(op.operation), version: positiveInteger(op.version, 'operation version') });
        });
        unique(operations, op => JSON.stringify([op.operation, op.version]), 'operation');
        return Object.freeze({ id: identifier(value.id), address: address(value.address), role: choice(value.role, ComponentRole, 'component role'), trustDomain: identifier(value.trustDomain), dependencies: strings(array(value.dependencies, 'construction dependencies'), 'construction dependency'), resources: strings(array(value.resources, 'resources'), 'resource'), operations: Object.freeze(operations) });
    }
}
