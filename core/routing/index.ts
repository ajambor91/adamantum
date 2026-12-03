import { AbstractComponent } from '../runtime/index.js';

/** Application routing class; trusted dispatch is composed by the runtime. */
export abstract class AbstractRouter<Env = unknown> extends AbstractComponent<Env> {}
