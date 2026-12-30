import * as React from "react";
import { ArrowExpand01Icon, Copy01Icon, Download01Icon } from "@hugeicons/core-free-icons";
import {
  defaultComponents,
  extractTableDataFromElement,
  StreamdownContext,
  TableCopyDropdown,
  TableDownloadDropdown,
  tableDataToCSV,
  tableDataToMarkdown,
  tableDataToTSV,
  type ExtraProps,
  type TableData,
} from "streamdown";

import { Button } from "@hanoki/ui/components/button";
import {
  Dialog,
  DialogBar,
  DialogContent,
  DialogFill,
  DialogTitle,
} from "@hanoki/ui/components/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@hanoki/ui/components/menu";

type MarkdownTableProps = React.ComponentProps<"table"> & ExtraProps;

const StreamingTable = defaultComponents.table;

/** Streamdown's table, with a large dialog in place of its full-screen view. */
export function MarkdownTable(props: MarkdownTableProps) {
  const { isAnimating } = React.useContext(StreamdownContext);
  // Streamdown's own follows the newest row while it is written; its buttons are off until then.
  return isAnimating ? <StreamingTable {...props} /> : <FinishedTable {...props} />;
}

function FinishedTable({
  children,
  className: _className,
  node: _node,
  ...props
}: MarkdownTableProps) {
  const { tableMaxHeight } = React.useContext(StreamdownContext);
  const [open, setOpen] = React.useState(false);

  return (
    <div
      className="my-4 flex flex-col gap-2 rounded-lg border border-border bg-sidebar p-2"
      data-streamdown="table-wrapper"
    >
      <div className="flex items-center justify-end gap-1">
        <TableCopyDropdown />
        <TableDownloadDropdown />
        <Button
          size="s"
          icon={ArrowExpand01Icon}
          label="Open table"
          onClick={() => setOpen(true)}
        />
      </div>
      <div
        className="overflow-auto rounded-md border border-border bg-background"
        style={{ maxHeight: tableMaxHeight }}
      >
        <table className="w-full divide-y divide-border" data-streamdown="table" {...props}>
          {children}
        </table>
      </div>
      <TableDialog open={open} onOpenChange={setOpen}>
        {children}
      </TableDialog>
    </div>
  );
}

function TableDialog({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: React.ReactNode;
}) {
  const tableRef = React.useRef<HTMLTableElement>(null);
  const withTable = (use: (data: TableData) => void) => () => {
    if (tableRef.current) use(extractTableDataFromElement(tableRef.current));
  };
  const copy = (format: (data: TableData) => string) =>
    withTable((data) => void navigator.clipboard.writeText(format(data)));

  return (
    <Dialog open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogContent size="l">
        <DialogBar
          closeLabel="Close table"
          tools={
            <>
              <Menu>
                <MenuTrigger render={<Button icon={Copy01Icon} label="Copy table" />} />
                <MenuContent align="end">
                  <MenuItem onSelect={copy(tableDataToMarkdown)}>Markdown</MenuItem>
                  <MenuItem onSelect={copy(tableDataToCSV)}>CSV</MenuItem>
                  <MenuItem onSelect={copy(tableDataToTSV)}>TSV</MenuItem>
                </MenuContent>
              </Menu>
              <Menu>
                <MenuTrigger render={<Button icon={Download01Icon} label="Download table" />} />
                <MenuContent align="end">
                  <MenuItem
                    onSelect={withTable((data) =>
                      download("table.csv", tableDataToCSV(data), "text/csv"),
                    )}
                  >
                    CSV
                  </MenuItem>
                  <MenuItem
                    onSelect={withTable((data) =>
                      download("table.md", tableDataToMarkdown(data), "text/markdown"),
                    )}
                  >
                    Markdown
                  </MenuItem>
                </MenuContent>
              </Menu>
            </>
          }
        >
          <DialogTitle>Table</DialogTitle>
        </DialogBar>
        <DialogFill className="overflow-auto">
          {open ? (
            <div className="hk-prose px-3.5 pb-3.5">
              <table
                ref={tableRef}
                className="w-full overflow-visible [&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10 [&_thead]:bg-hk-pop"
              >
                {children}
              </table>
            </div>
          ) : null}
        </DialogFill>
      </DialogContent>
    </Dialog>
  );
}

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
