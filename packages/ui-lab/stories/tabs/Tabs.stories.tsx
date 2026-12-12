import { Force } from '../../playground/Force';
import { CommitIcon, GlobeIcon } from '@bica/ui/icons/icons';
import { Tabs, TabsList, TabsTab } from '@bica/ui/tabs/Tabs';

export function States() {
  return (
    <div class="flex flex-col items-start gap-3">
      <Tabs defaultValue="changes">
        <TabsList aria-label="Rest">
          <TabsTab value="changes" icon={CommitIcon}>
            Changes
          </TabsTab>
          <TabsTab value="browser" icon={GlobeIcon}>
            Browser
          </TabsTab>
        </TabsList>
      </Tabs>
      <Tabs defaultValue="changes">
        <TabsList aria-label="Hover">
          <TabsTab value="changes" icon={CommitIcon}>
            Changes
          </TabsTab>
          <Force state="hover">
            <TabsTab value="browser" icon={GlobeIcon}>
              Browser
            </TabsTab>
          </Force>
        </TabsList>
      </Tabs>
      <Tabs defaultValue="changes">
        <TabsList aria-label="Focus">
          <Force state="focus">
            <TabsTab value="changes" icon={CommitIcon}>
              Changes
            </TabsTab>
          </Force>
          <TabsTab value="browser" icon={GlobeIcon}>
            Browser
          </TabsTab>
        </TabsList>
      </Tabs>
    </div>
  );
}

export function Variants() {
  return (
    <div class="flex flex-col items-start gap-3">
      <Tabs defaultValue="changes">
        <TabsList aria-label="Blue" variant="blue">
          <TabsTab value="changes" icon={CommitIcon}>
            Changes
          </TabsTab>
          <TabsTab value="browser" icon={GlobeIcon}>
            Browser
          </TabsTab>
        </TabsList>
      </Tabs>
      <Tabs defaultValue="all">
        <TabsList aria-label="Gray" variant="gray">
          <TabsTab value="all">All</TabsTab>
          <TabsTab value="connected">Connected</TabsTab>
          <Force state="hover">
            <TabsTab value="available">Available</TabsTab>
          </Force>
        </TabsList>
      </Tabs>
    </div>
  );
}
