/**
 * DataTableToolbar - Toolbar component for DataTable
 *
 * Provides search, filter, and action button functionality
 *
 * @example
 * ```tsx
 * <DataTableToolbar
 *   table={table}
 *   searchColumn="name"
 *   searchPlaceholder="Search by name..."
 *   filters={[{ column: 'status', title: 'Status', options: [...] }]}
 *   actions={<Button>New</Button>}
 * />
 * ```
 */
import type { Table } from "@tanstack/react-table";
import { X, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTableFacetedFilter } from "./data-table-faceted-filter";
import { DataTableViewOptions } from "./data-table-view-options";
import type { LucideIcon } from "lucide-react";

export interface FilterOption {
  label: string;
  value: string;
  icon?: LucideIcon;
}

export interface FilterConfig {
  /** Column to filter */
  column: string;
  /** Filter title */
  title: string;
  /** Filter options */
  options: FilterOption[];
}

interface DataTableToolbarProps<TData> {
  table: Table<TData>;
  /** Column to search */
  searchColumn?: string;
  /** Search placeholder text */
  searchPlaceholder?: string;
  /** Filter configurations */
  filters?: FilterConfig[];
  /** Additional action buttons */
  actions?: React.ReactNode;
}

export function DataTableToolbar<TData>({
  table,
  searchColumn,
  searchPlaceholder = "Search...",
  filters,
  actions,
}: DataTableToolbarProps<TData>) {
  const isFiltered = table.getState().columnFilters.length > 0;

  // Get search column instance
  const searchColumnInstance = searchColumn
    ? table.getColumn(searchColumn)
    : undefined;

  return (
    <div className="flex items-center justify-between">
      <div className="flex flex-1 items-center space-x-2">
        {/* Search input */}
        {searchColumnInstance && (
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={searchPlaceholder}
              value={(searchColumnInstance.getFilterValue() as string) ?? ""}
              onChange={(event) =>
                searchColumnInstance.setFilterValue(event.target.value)
              }
              className="h-8 w-[150px] pl-8 lg:w-[250px]"
            />
          </div>
        )}

        {/* Filters */}
        {filters?.map((filter) => {
          const column = table.getColumn(filter.column);
          if (!column) return null;

          return (
            <DataTableFacetedFilter
              key={filter.column}
              column={column}
              title={filter.title}
              options={filter.options}
            />
          );
        })}

        {/* Reset filters button */}
        {isFiltered && (
          <Button
            variant="ghost"
            onClick={() => table.resetColumnFilters()}
            className="h-8 px-2 lg:px-3"
          >
            Reset filters
            <X className="ml-2 h-4 w-4" />
          </Button>
        )}
      </div>

      <div className="flex items-center space-x-2">
        {/* Action buttons */}
        {actions}

        {/* Column visibility options */}
        <DataTableViewOptions table={table} />
      </div>
    </div>
  );
}
