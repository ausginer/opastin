// How many countries match: a component that takes the translation from the context itself.
import type { Use } from '../../types.ts';
import { Translate } from '../translate.ts';

export type Props = { count: number };
export const init = (props: Props, use: Use) => ({ translate: use(Translate) });
export type Model = ReturnType<typeof init>;

export function Status({ count }: Props, { translate }: Model) {
  return <p role="status">{count} {translate('found')}</p>;
}
