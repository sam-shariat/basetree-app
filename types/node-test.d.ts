declare module "node:test" {
  export default function test(
    name: string,
    fn: () => void | Promise<void>
  ): void;
  export function describe(
    name: string,
    fn: () => void | Promise<void>
  ): void;
  export function it(
    name: string,
    fn: () => void | Promise<void>
  ): void;
}
