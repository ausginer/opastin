export interface ReactiveController {
  hostConnected?(): void;
  hostDisconnected?(): void;
}
