import { AbstractComponent } from '../runtime/AbstractComponent.js';

/** Application routing class; trusted dispatch is composed by the runtime. */
export abstract class AbstractRouter<Env = unknown> extends AbstractComponent<Env> {}
