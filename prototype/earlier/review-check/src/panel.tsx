export const Panel = ({ title, children }: { title: string; children: unknown }) => (
  <section class="panel">
    <h1>{title}</h1>
    {children}
  </section>
);
