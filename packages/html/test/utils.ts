import { walkTree } from '../src/utils.js';

export function cleanup(element: Node): void {
  for (const node of walkTree(element, NodeFilter.SHOW_COMMENT)) {
    if (node.nodeType === Node.COMMENT_NODE) {
      if ((node as Comment).data.startsWith('{{opastin')) {
        (node as Comment).data = '{{opastin-placeholder}}';
      }
    }
  }
}
