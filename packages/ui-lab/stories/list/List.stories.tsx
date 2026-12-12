import { List, rowClass } from '@bica/ui/list/List';

/** Ours only: BoardUI's free tier has no list to compare with. */
export function States() {
  return (
    <div class="flex w-[34rem] max-w-full flex-col gap-6">
      <List footer="Times are the dev machine's.">
        <li class={[rowClass, 'flex-col gap-0.5']}>
          <span class="text-body-medium text-fg">
            Remind me to pay the electricity bill
          </span>
          <span class="text-caption-1-regular text-muted">
            Sat 12 Dec, 18:55 · in 2h
          </span>
        </li>
        <li class={[rowClass, 'flex-col gap-0.5']}>
          <span class="text-body-medium text-fg">
            Check my inbox and calendar
          </span>
          <span class="text-caption-1-regular text-muted">
            weekdays at 08:00
          </span>
        </li>
      </List>
      <List
        title="bica"
        aside={<span class="text-caption-1-regular text-muted">1</span>}
      >
        <li>
          <a
            href="#q3"
            class={[rowClass, 'items-center transition-colors hover:bg-hover']}
          >
            <span class="flex-1 text-body-medium text-fg">Q3 sales</span>
            <span class="text-caption-1-regular text-muted">11m</span>
          </a>
        </li>
      </List>
    </div>
  );
}
