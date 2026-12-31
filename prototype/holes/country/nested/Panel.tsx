// A section with a heading; what the parent puts between <Panel> and </Panel> goes after the heading.
export type Props = { heading: string; children: JSX.Element };

export function Panel({ heading, children }: Props) {
  return (
    <section>
      <h2>{heading}</h2>
      {children}
    </section>
  );
}
