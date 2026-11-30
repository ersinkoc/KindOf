import { kindOfCore } from '../core/kind-of';
import type { TypePlugin, TypeChecker, KindOfInstance, PluginOptions } from './types';

class KindOfExtended {
  private plugins: Map<string, TypePlugin> = new Map();
  private customTypes: Map<string, TypeChecker> = new Map();
  private typeOrder: string[] = [];
  private pluginTypes: Map<string, Map<string, TypeChecker>> = new Map();

  constructor() {
    // Bind the function to maintain proper context
    const boundFunction = this.detect.bind(this);
    Object.setPrototypeOf(boundFunction, KindOfExtended.prototype);
    Object.assign(boundFunction, this);
    return boundFunction as any;
  }

  detect(value: unknown): string {
    // Check custom types first (in reverse order for priority)
    for (let i = this.typeOrder.length - 1; i >= 0; i--) {
      const typeName = this.typeOrder[i];
      if (!typeName) continue;
      const checker = this.customTypes.get(typeName);
      if (checker && checker(value)) {
        return typeName;
      }
    }

    // Fall back to core detection
    return kindOfCore(value);
  }

  use(plugin: TypePlugin, options: PluginOptions = {}): this {
    if (this.plugins.has(plugin.name)) {
      throw new Error(`Plugin "${plugin.name}" is already registered`);
    }

    // Validate every type name before changing anything, so a conflict leaves the
    // instance exactly as it was.
    const prefix = options.prefix || '';
    const entries = Object.entries(plugin.types).map(
      ([typeName, checker]) => [prefix + typeName, checker] as const
    );
    if (!options.override) {
      for (const [fullTypeName] of entries) {
        if (this.customTypes.has(fullTypeName)) {
          throw new Error(`Type "${fullTypeName}" is already defined`);
        }
      }
    }

    this.plugins.set(plugin.name, plugin);
    const registered = new Map<string, TypeChecker>();
    for (const [fullTypeName, checker] of entries) {
      this.setType(fullTypeName, checker);
      registered.set(fullTypeName, checker);
    }
    this.pluginTypes.set(plugin.name, registered);

    // Call setup if provided
    if (plugin.setup) {
      plugin.setup(this as any);
    }

    return this;
  }

  unuse(pluginName: string): this {
    const plugin = this.plugins.get(pluginName);
    if (!plugin) {
      throw new Error(`Plugin "${pluginName}" is not registered`);
    }

    // Call teardown if provided
    if (plugin.teardown) {
      plugin.teardown();
    }

    // Remove the types this plugin registered (under their prefixed names), unless
    // another plugin or defineType() has since replaced them.
    const registered = this.pluginTypes.get(pluginName);
    if (registered) {
      for (const [typeName, checker] of registered) {
        if (this.customTypes.get(typeName) === checker) {
          this.deleteType(typeName);
        }
      }
    }

    this.pluginTypes.delete(pluginName);
    this.plugins.delete(pluginName);
    return this;
  }

  defineType(name: string, checker: TypeChecker): this {
    if (this.customTypes.has(name)) {
      throw new Error(`Type "${name}" is already defined`);
    }
    this.setType(name, checker);
    return this;
  }

  removeType(name: string): this {
    if (!this.customTypes.has(name)) {
      throw new Error(`Type "${name}" is not defined`);
    }
    this.deleteType(name);
    return this;
  }

  private setType(name: string, checker: TypeChecker): void {
    if (this.customTypes.has(name)) {
      this.deleteType(name);
    }
    this.customTypes.set(name, checker);
    this.typeOrder.push(name);
  }

  private deleteType(name: string): void {
    this.customTypes.delete(name);
    const index = this.typeOrder.indexOf(name);
    if (index !== -1) {
      this.typeOrder.splice(index, 1);
    }
  }

  getCustomTypes(): Record<string, TypeChecker> {
    return Object.fromEntries(this.customTypes);
  }

  hasType(name: string): boolean {
    return this.customTypes.has(name);
  }
}

export function createKindOfInstance(): KindOfInstance {
  return new KindOfExtended() as any;
}

export function createPlugin(config: TypePlugin): TypePlugin {
  const plugin: TypePlugin = {
    name: config.name,
    version: config.version,
    types: config.types,
  };
  
  if (config.setup) {
    plugin.setup = config.setup;
  }
  
  if (config.teardown) {
    plugin.teardown = config.teardown;
  }
  
  return plugin;
}