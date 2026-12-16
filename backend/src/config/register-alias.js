import { registerHooks } from "node:module"

const srcRoot = new URL("../", import.meta.url)

registerHooks({
  resolve(specifier, context, nextResolve) {
    const target = specifier.startsWith("@/")
      ? new URL(`./${specifier.slice(2)}`, srcRoot).href
      : specifier

    return nextResolve(target, context)
  },
})
