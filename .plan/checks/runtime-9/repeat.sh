# Repeats the changes of ../runtime-8/witnesses.mjs that touch what the repairs changed, with all tests of the package, one engine after another.
# sh repeat.sh <root of a clone with built packages>
cd "${1:?}" || exit 1
for engine in chromium firefox webkit; do
  echo "$engine"
  while read -r name; do
    node .plan/checks/runtime-8/witnesses.mjs "$engine" "$name" < /dev/null | grep -E '^(fails|SURVIVED)|Error'
  done <<'NAMES'
a step notes no read
a place that fails subscribes to nothing
a place that fails subscribes only to the innermost read
an instance notes no read
init does not subscribe to the props
the reads of a repair stay
an error stays after a later success
what threw does not end
a later error goes on
no repair is undone
a repair is undone only after the first attempt
the repairs are undone in the other order
the first attempt of a repair starts
the first attempt of the host does not end
a mismatch renders everything again
a repair is not reported
a repair of the host is not reported
a dropped repair is reported
each element that differs gets the events
an option gets the events
a radio button that lost the choice gets the events
a select gets the events for each option
an element is chosen after the events of the one before
the events come before the last runtime
the events do not bubble
a dropped element gets the events
nothing is told at pageshow
each pageshow counts
the listener stays after the end
mount subscribes the effect around it
hydrate subscribes the effect around it
the end of a host subscribes
the end of a host is not a batch
the returned function runs before the removal
the error of an effect stays after its end
an error in runtime is not reported
the runtimes run in the round of the writes
waiting does not start the count again
the end of an update subscribes
a fragment subscribes its place
NAMES
done
