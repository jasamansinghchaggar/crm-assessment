import { execFileSync } from "node:child_process"
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises"

const output = ".vercel/output"
const api = `${output}/functions/api.func`
const { regions } = JSON.parse(await readFile("vercel.json", "utf8"))

execFileSync("npm", ["run", "build", "--prefix", "frontend"], {
  stdio: "inherit",
  env: { ...process.env, VITE_API_URL: "/api" },
})

// Generating the client only reads the schema; builds need no database access.
execFileSync("npm", ["run", "db:generate", "--prefix", "backend"], {
  stdio: "inherit",
  env: {
    ...process.env,
    APP_ENV: "standard",
    DATABASE_URL: "postgresql://localhost:5432/crm_build",
    JWT_SECRET: "unused-build-placeholder-not-a-runtime-secret",
  },
})

await rm(output, { recursive: true, force: true })
await mkdir(api, { recursive: true })
await cp("frontend/dist", `${output}/static`, { recursive: true })
await cp("backend/src", `${api}/src`, { recursive: true })
const backend = JSON.parse(await readFile("backend/package.json", "utf8"))
const lock = JSON.parse(await readFile("backend/package-lock.json", "utf8"))
// The generated client only needs Prisma's runtime utilities. Omitting the
// client package's CLI peers keeps Studio and the migration engine out of Lambda.
const dependencies = { ...backend.dependencies }
delete dependencies["@prisma/client"]
dependencies["@prisma/client-runtime-utils"] =
  lock.packages["node_modules/@prisma/client-runtime-utils"].version
lock.packages[""] = { ...lock.packages[""], dependencies, devDependencies: {} }
await writeFile(`${api}/package.json`, JSON.stringify({
  name: backend.name,
  version: backend.version,
  private: true,
  type: "module",
  dependencies,
  overrides: backend.overrides,
}))
await writeFile(`${api}/package-lock.json`, JSON.stringify(lock))

execFileSync("npm", ["ci", "--omit=dev", "--omit=peer"], { cwd: api, stdio: "inherit" })

await writeFile(
  `${api}/.vc-config.json`,
  JSON.stringify({
    runtime: "nodejs24.x",
    handler: "src/vercel.js",
    launcherType: "Nodejs",
    regions,
  })
)

await writeFile(
  `${output}/config.json`,
  JSON.stringify({
    version: 3,
    routes: [
      {
        src: "^/api(?:/(.*))?$",
        dest: "/api",
        transforms: [{ type: "request.path", op: "set", args: "/api/$1" }],
      },
      { handle: "filesystem" },
      { src: "/assets/.*", status: 404 },
      { src: "/.*", dest: "/index.html" },
    ],
  })
)
