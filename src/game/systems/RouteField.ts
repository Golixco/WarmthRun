/** Reverse breadth-first search. Rebuild only when the objective or a barrier changes. */
export class RouteField {
  private readonly distance: Int16Array;
  private readonly queue: Int32Array;
  private readonly offsets: number[];

  constructor(private readonly width: number, private readonly collision: readonly number[]) {
    this.distance = new Int16Array(collision.length).fill(-1);
    this.queue = new Int32Array(collision.length);
    this.offsets = [1, -1, width, -width];
  }

  public build(goal: number, blocked: Set<number>): void {
    this.distance.fill(-1);
    if (goal < 0 || goal >= this.distance.length || this.collision[goal]) return;
    this.distance[goal] = 0;
    this.queue[0] = goal;
    let end = 1;
    for (let head = 0; head < end; head++) {
      const from = this.queue[head];
      for (const step of this.offsets) {
        const next = from + step;
        if (this.distance[next] !== -1 || this.collision[next] || blocked.has(next)) continue;
        if (Math.abs(next % this.width - from % this.width) > 1) continue;
        this.distance[next] = this.distance[from] + 1;
        this.queue[end++] = next;
      }
    }
  }

  public steps(index: number): number {
    return this.distance[index] ?? -1;
  }

  public trace(start: number, limit: number): number[] {
    const path: number[] = [];
    let at = start;
    let direction = 0;
    while (this.steps(at) > 0 && path.length < limit) {
      // Prefer continuing straight to avoid a staircase through open plazas.
      if (this.steps(at + direction) !== this.steps(at) - 1) {
        direction = this.offsets.find(step =>
          this.steps(at + step) === this.steps(at) - 1 &&
          Math.abs((at + step) % this.width - at % this.width) <= 1,
        ) ?? 0;
      }
      if (!direction) break;
      at += direction;
      path.push(at);
    }
    return path;
  }
}
