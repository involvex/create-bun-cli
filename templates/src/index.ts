#!/usr/bin/env bun

import pkg from "../package.json" with { type: "json" }

type PackageInfo = {
  name: string
  version: string
  description?: string
  author?: string
}

const packageInfo = pkg as PackageInfo

function printHelp(): void {
  console.log(`${packageInfo.name} — ${packageInfo.description ?? "CLI"}

Usage:
  {{name}} [options]

Options:
  -h, --help     Show this help
  -v, --version  Show version
      --about    Show package name, version, and author
`)
}

function printVersion(): void {
  console.log(packageInfo.version)
}

function printAbout(): void {
  console.log(`${packageInfo.name} v${packageInfo.version}`)
  if (packageInfo.author) {
    console.log(`Author: ${packageInfo.author}`)
  }
}

const args = process.argv.slice(2)

if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
  printHelp()
  process.exit(0)
}

if (args.includes("-v") || args.includes("--version")) {
  printVersion()
  process.exit(0)
}

if (args.includes("--about")) {
  printAbout()
  process.exit(0)
}

const unknown = args.find((arg) => arg.startsWith("-"))
if (unknown !== undefined) {
  console.error(`Unknown option: ${unknown}`)
  console.error("Try '{{name}} --help' for usage.")
  process.exit(1)
}

console.error(`Unexpected argument: ${args[0]}`)
console.error("Try '{{name}} --help' for usage.")
process.exit(1)
