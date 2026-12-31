// The benchmark's view as an author writes it.
type Row = { id: number; label: string };
export const init = () => ({ rows: [] as Row[], selected: 0 });
type Model = ReturnType<typeof init>;

export function Bench({}: {}, { rows, selected }: Model) {
  return (
    <table class="table table-hover table-striped test-data">
      <tbody>
        {rows.map(({ id, label }) => (
          <tr key={id} class={id === selected ? 'danger' : ''}>
            <td class="col-md-1">{id}</td>
            <td class="col-md-4"><a>{label}</a></td>
            <td class="col-md-1"><a><span class="glyphicon glyphicon-remove" aria-hidden="true" /></a></td>
            <td class="col-md-6" />
          </tr>
        ))}
      </tbody>
    </table>
  );
}
