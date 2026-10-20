import { test, expect } from "vitest";
import { EventEmitter } from "node:events";
import path from "node:path";
import { buildNodeArgs, NodeProcess } from "../launcher.mjs";

const MAIN = "C:\Program Files\Foundry Virtual Tabletop\resources\app\main.js";

test("buildNodeArgs uses a main.js path as is", () => {
  expect(buildNodeArgs({ foundryPath: MAIN, port: 30000 })).toEqual([MAIN, "--port=30000"]);
});

test("buildNodeArgs appends resources/app/main.js to an install folder", () => {
  expect(buildNodeArgs({ foundryPath: "D:\FVTT", port: 30001 })[0]).toBe(path.join("D:\FVTT", "resources", "app", "main.js"));
});

test("buildNodeArgs adds --dataPath and the extra args as one argument", () => {
  expect(buildNodeArgs({ foundryPath: "D:\FVTT\main.js", dataPath: "D:\Data", port: 30000, args: "--world=test --noupnp" }))
    .toEqual(["D:\FVTT\main.js", "--dataPath=D:\Data", "--port=30000", "--world=test --noupnp"]);
});

test("buildNodeArgs keeps paths with spaces whole", () => {
  const args = buildNodeArgs({ foundryPath: MAIN, dataPath: "D:\My Data", port: 30000 });
  expect(args).toEqual([MAIN, "--dataPath=D:\My Data", "--port=30000"]);
});

function fakeSpawn() {
  const children = [];
  const spawn = (cmd, args, opts) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.killed = false;
    child.kill = () => { child.killed = true; return true; };
    Object.assign(child, { cmd, args, opts });
    children.push(child);
    return child;
  };
  return { spawn, children };
}
const server = { foundryPath: MAIN, port: 30000 };

test("NodeProcess forwards stdout, stderr and close", () => {
  const { spawn, children } = fakeSpawn();
  const events = [];
  const p = new NodeProcess({ spawn, onEvent: (e) => events.push(e) });
  p.start(server);
  expect(children[0].cmd).toBe("node");
  expect(children[0].args).toEqual([MAIN, "--port=30000"]);
  expect(p.running).toBe(true);
  children[0].stdout.emit("data", Buffer.from("Server started\n"));
  children[0].stderr.emit("data", Buffer.from("warn\n"));
  children[0].emit("close", 0);
  expect(events).toEqual([{ type: "stdout", data: "Server started\n" }, { type: "stderr", data: "warn\n" }, { type: "close", data: "0" }]);
  expect(p.running).toBe(false);
});

test("NodeProcess.start kills the running child first", () => {
  const { spawn, children } = fakeSpawn();
  const p = new NodeProcess({ spawn, onEvent: () => {} });
  p.start(server);
  p.start(server);
  expect(children[0].killed).toBe(true);
  expect(children[1].killed).toBe(false);
});

test("NodeProcess.dispose kills the child", () => {
  const { spawn, children } = fakeSpawn();
  const p = new NodeProcess({ spawn, onEvent: () => {} });
  p.start(server);
  p.dispose();
  expect(children[0].killed).toBe(true);
  expect(p.running).toBe(false);
});

test("NodeProcess ignores output and close from a replaced child", () => {
  const { spawn, children } = fakeSpawn();
  const events = [];
  const p = new NodeProcess({ spawn, onEvent: (e) => events.push(e) });
  p.start(server);
  p.start(server);
  children[0].stdout.emit("data", Buffer.from("old\n"));
  children[0].emit("close", 1);
  expect(events).toEqual([]);
  expect(p.running).toBe(true);
});
