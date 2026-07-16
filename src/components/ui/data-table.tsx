/**
 * DataTable - Main table component with all features integrated
 *
 * A complete table component with search, filter, pagination, and loading states
 *
 * @example
 * ```tsx
 * <DataTable
 *   columns={columns}
 *   data={data}
 *   loading={isLoading}
 *   toolbar={{ searchColumn: 'name', filters: statusFilters }}
 *   pagination
 * />
 * ```
 */
import * as React from "react";
import {
  type ColumnDef,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from "@tanstack/react-table";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DataTablePagination } from "./data-table-pagination";
import { DataTableToolbar, type FilterConfig } from "./data-table-toolbar";
import { DataTableSkeleton } from "./data-table-skeleton";

interface DataTableProps<TData, TValue> {
  /** Table column definitions */
  columns: ColumnDef<TData, TValue>[];
  /** Table data */
  data: TData[];
  /** Loading state */
  loading?: boolean;
  /** Toolbar configuration */
  toolbar?: {
    /** Column to search */
    searchColumn?: string;
    /** Search placeholder text */
    searchPlaceholder?: string;
    /** Filter configurations */
    filters?: FilterConfig[];
    /** Additional action buttons */
    actions?: React.ReactNode;
  };
  /** Pagination configuration */
  pagination?: boolean | { pageSize?: number; pageSizeOptions?: number[] };
  /** Enable row selection */
  rowSelection?: boolean;
  /** Row click handler */
  onRowClick?: (row: TData) => void;
  /** Empty state message */
  emptyMessage?: string;
  /** Column visibility control */
  columnVisibility?: VisibilityState;
  /** Default sorting state */
  defaultSorting?: SortingState;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  loading = false,
  toolbar,
  pagination = true,
  rowSelection = false,
  onRowClick,
  emptyMessage = "No data",
  columnVisibility: initialColumnVisibility,
  defaultSorting,
}: DataTableProps<TData, TValue>) {
  const [sorting, setSorting] = React.useState<SortingState>(
    defaultSorting ?? [],
  );
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  );
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(initialColumnVisibility ?? {});
  const [rowSelectionState, setRowSelectionState] = React.useState({});

  // Parse pagination config
  const paginationConfig = React.useMemo(() => {
    if (pagination === false) return undefined;
    if (pagination === true)
      return { pageSize: 10, pageSizeOptions: [10, 20, 50, 100] };
    return {
      pageSize: pagination.pageSize ?? 10,
      pageSizeOptions: pagination.pageSizeOptions ?? [10, 20, 50, 100],
    };
  }, [pagination]);

  const [paginationState, setPaginationState] = React.useState({
    pageIndex: 0,
    pageSize: paginationConfig?.pageSize ?? 10,
  });

  // Update pageSize when external pagination config changes
  React.useEffect(() => {
    if (paginationConfig) {
      setPaginationState((prev) => ({
        ...prev,
        pageSize: paginationConfig.pageSize,
      }));
    }
  }, [paginationConfig?.pageSize]);

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: paginationConfig
      ? getPaginationRowModel()
      : undefined,
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelectionState,
    onPaginationChange: setPaginationState,
    enableRowSelection: rowSelection,
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection: rowSelectionState,
      pagination: paginationState,
    },
  });

  if (loading) {
    return <DataTableSkeleton columnCount={columns.length} rowCount={5} />;
  }

  return (
    <div className="space-y-4">
      {toolbar && (
        <DataTableToolbar
          table={table}
          searchColumn={toolbar.searchColumn}
          searchPlaceholder={toolbar.searchPlaceholder}
          filters={toolbar.filters}
          actions={toolbar.actions}
        />
      )}

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && "selected"}
                  className={onRowClick ? "cursor-pointer" : undefined}
                  onClick={() => onRowClick?.(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {paginationConfig && (
        <DataTablePagination
          table={table}
          pageSizeOptions={paginationConfig.pageSizeOptions}
        />
      )}
    </div>
  );
}
