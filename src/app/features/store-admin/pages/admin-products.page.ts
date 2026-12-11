import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ActivatedRoute } from '@angular/router';
import { StoreProduct } from '../../../core/models/saas.models';
import { AdminI18nService } from '../../../core/services/admin-i18n.service';
import { SaasStoreService } from '../../../core/services/saas-store.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  ParsedProductImportSummary,
  downloadSampleProductCsv,
  parseProductImportCsv,
} from '../../../core/utils/csv-product-import.util';
import { uploadCompressedImageForTenant } from '../../../core/utils/image-compress.util';
import { TenantAdminService } from '../services/tenant-admin.service';

@Component({
  selector: 'app-admin-products-page',
  imports: [ReactiveFormsModule, MatIconModule, DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-1 rounded-xl border border-zinc-200 bg-zinc-100 p-1">
          <button
            type="button"
            (click)="tab.set('PRODUCTS')"
            class="rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
            [class]="tab() === 'PRODUCTS' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-950'"
          >
            {{ i18n.bi('All Products', 'সকল পণ্য') }} ({{ tenantAdmin.products().length }})
          </button>
          <button
            type="button"
            (click)="tab.set('CATEGORIES')"
            class="rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap"
            [class]="tab() === 'CATEGORIES' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-950'"
          >
            {{ i18n.bi('Categories', 'ক্যাটাগরি') }} ({{ tenantAdmin.categories().length }})
          </button>
        </div>

        @if (tab() === 'PRODUCTS') {
          <div class="flex w-full sm:w-auto flex-wrap items-center gap-2">
            <input
              type="search"
              [value]="searchQuery()"
              (input)="searchQuery.set($any($event.target).value)"
              [placeholder]="i18n.bi('Search product or SKU...', 'পণ্য বা SKU খুঁজুন...')"
              class="flex-1 sm:w-48 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs focus:border-zinc-950 focus:outline-none"
            />
            <button
              type="button"
              (click)="openCsvModal()"
              class="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">upload_file</mat-icon>
              <span>{{ i18n.bi('Import CSV', 'CSV ইমপোর্ট') }}</span>
            </button>
            <button
              type="button"
              (click)="openNewProduct()"
              class="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 whitespace-nowrap shrink-0"
            >
              <mat-icon class="!text-[16px] !w-4 !h-4">add</mat-icon>
              <span>{{ i18n.bi('Add Product', 'নতুন পণ্য যোগ') }}</span>
            </button>
          </div>
        }
      </div>

      @if (tab() === 'PRODUCTS') {
        @if (filteredProducts().length === 0) {
          <div class="rounded-xl border border-zinc-200 bg-white p-8 text-center text-xs text-zinc-500">
            {{ i18n.bi('No products found. Click Add Product or Import CSV to create your inventory.', 'কোনো পণ্য পাওয়া যায়নি। নতুন পণ্য যোগ করুন বা CSV ইমপোর্ট করুন।') }}
          </div>
        } @else {
          <div class="rounded-xl border border-zinc-200 bg-white overflow-hidden">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs">
                <thead class="border-b border-zinc-200 bg-zinc-50 text-zinc-500">
                  <tr>
                    <th class="px-4 py-3 font-medium">{{ i18n.bi('Product', 'পণ্য') }}</th>
                    <th class="px-4 py-3 font-medium">{{ i18n.bi('Category', 'ক্যাটাগরি') }}</th>
                    <th class="px-4 py-3 font-medium text-right">{{ i18n.bi('Purchase Cost', 'ক্রয় মূল্য') }}</th>
                    <th class="px-4 py-3 font-medium text-right">{{ i18n.bi('Sale Price', 'বিক্রয় মূল্য') }}</th>
                    <th class="px-4 py-3 font-medium">{{ i18n.bi('Inline Stock', 'স্টক পরিমাণ') }}</th>
                    <th class="px-4 py-3 font-medium">{{ i18n.bi('Status', 'স্ট্যাটাস') }}</th>
                    <th class="px-4 py-3 font-medium text-right">{{ i18n.bi('Edit', 'সম্পাদনা') }}</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-zinc-100">
                  @for (p of filteredProducts(); track p.id) {
                    <tr class="hover:bg-zinc-50/70">
                      <td class="px-4 py-3">
                        <div class="flex items-center gap-3">
                          <img
                            [src]="p.desktopImage || '/src/assets/images/product_panjabi_navy_1795042507249.jpg'"
                            [alt]="p.name"
                            referrerpolicy="no-referrer"
                            class="h-10 w-10 rounded-lg border border-zinc-200 object-cover shrink-0"
                          />
                          <div>
                            <p class="font-semibold text-zinc-950">{{ p.name }}</p>
                            <p class="font-mono text-[11px] text-zinc-500">{{ p.sku || 'NO-SKU' }}</p>
                          </div>
                        </div>
                      </td>
                      <td class="px-4 py-3 text-zinc-600">{{ p.categoryName || 'General' }}</td>
                      <td class="px-4 py-3 text-right font-mono text-zinc-600 tabular-nums">৳{{ p.purchaseCost | number }}</td>
                      <td class="px-4 py-3 text-right font-mono font-semibold text-zinc-950 tabular-nums">৳{{ p.salePrice | number }}</td>
                      <td class="px-4 py-3">
                        <div class="flex items-center gap-1.5">
                          <button
                            type="button"
                            (click)="bumpStock(p, -1)"
                            class="h-6 w-6 rounded border border-zinc-200 bg-white font-mono hover:bg-zinc-100"
                          >
                            -
                          </button>
                          <span
                            class="w-10 text-center font-mono font-semibold tabular-nums"
                            [class]="p.stockQty <= (p.lowStockThreshold ?? 5) ? 'text-red-600' : 'text-zinc-950'"
                          >
                            {{ p.stockQty }}
                          </span>
                          <button
                            type="button"
                            (click)="bumpStock(p, 1)"
                            class="h-6 w-6 rounded border border-zinc-200 bg-white font-mono hover:bg-zinc-100"
                          >
                            +
                          </button>
                          @if (p.stockQty <= (p.lowStockThreshold ?? 5)) {
                            <span class="text-[10px] font-medium text-red-600">{{ i18n.bi('Low', 'কম') }}</span>
                          }
                        </div>
                      </td>
                      <td class="px-4 py-3 font-medium" [class]="p.status === 'ACTIVE' ? 'text-emerald-700' : 'text-zinc-500'">
                        {{ p.status }}
                      </td>
                      <td class="px-4 py-3 text-right">
                        <button type="button" (click)="editProduct(p)" class="text-zinc-700 hover:text-zinc-950 font-medium">
                          {{ i18n.bi('Edit', 'এডিট') }}
                        </button>
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      } @else {
        <!-- CATEGORIES VIEW -->
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div class="lg:col-span-4 rounded-xl border border-zinc-200 bg-white p-5">
            <h2 class="text-sm font-semibold text-zinc-950">{{ i18n.bi('Add Category', 'নতুন ক্যাটাগরি যোগ') }}</h2>
            <form [formGroup]="catForm" (ngSubmit)="addCategory()" class="mt-4 space-y-3 text-xs">
              <label class="block font-medium text-zinc-700">
                <span>{{ i18n.bi('Category Name', 'ক্যাটাগরির নাম') }}</span>
                <input formControlName="name" placeholder="e.g. Footwear" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2" />
              </label>
              <button type="submit" [disabled]="catForm.invalid" class="w-full rounded-lg bg-zinc-950 py-2 font-medium text-white hover:bg-zinc-800">
                {{ i18n.bi('Save Category', 'ক্যাটাগরি সেভ করুন') }}
              </button>
            </form>
          </div>
          <div class="lg:col-span-8 rounded-xl border border-zinc-200 bg-white divide-y divide-zinc-100">
            @for (c of tenantAdmin.categories(); track c.id) {
              <div class="flex items-center justify-between px-5 py-3 text-xs">
                <span class="font-medium text-zinc-950">{{ c.name }}</span>
                <span class="font-mono text-zinc-500">/{{ c.slug }} · Priority {{ c.priority }}</span>
              </div>
            }
          </div>
        </div>
      }

      <!-- ADD / EDIT PRODUCT MODAL -->
      @if (showProductModal()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close modal" (click)="showProductModal.set(false)" class="fixed inset-0 bg-black/50"></button>
          <div role="dialog" aria-modal="true" class="relative z-10 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <div class="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h3 class="text-sm font-semibold text-zinc-950">
                {{ editingId() ? i18n.bi('Edit Product', 'পণ্য সম্পাদনা') : i18n.bi('Add New Product', 'নতুন পণ্য যোগ করুন') }}
              </h3>
              <button type="button" (click)="showProductModal.set(false)" class="text-zinc-400 hover:text-zinc-900">
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <form [formGroup]="prodForm" (ngSubmit)="submitProduct()" class="mt-4 space-y-3 text-xs">
              <label class="block font-medium text-zinc-700">
                <span>Product Name</span>
                <input formControlName="name" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2" />
              </label>
              <div class="grid grid-cols-2 gap-3">
                <label class="block font-medium text-zinc-700">
                  <span>Category</span>
                  <select formControlName="categoryId" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2">
                    @for (c of tenantAdmin.categories(); track c.id) {
                      <option [value]="c.id">{{ c.name }}</option>
                    }
                    <option value="">Uncategorized</option>
                  </select>
                </label>
                <label class="block font-medium text-zinc-700">
                  <span>SKU</span>
                  <input formControlName="sku" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono" />
                </label>
              </div>
              <div class="grid grid-cols-3 gap-3">
                <label class="block font-medium text-zinc-700">
                  <span>Purchase Cost (৳)</span>
                  <input type="number" formControlName="purchaseCost" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono" />
                </label>
                <label class="block font-medium text-zinc-700">
                  <span>Regular Price (৳)</span>
                  <input type="number" formControlName="regularPrice" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono" />
                </label>
                <label class="block font-medium text-zinc-700">
                  <span>Sale Price (৳)</span>
                  <input type="number" formControlName="salePrice" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono" />
                </label>
              </div>
              <div class="grid grid-cols-3 gap-3">
                <label class="block font-medium text-zinc-700">
                  <span>Stock Qty</span>
                  <input type="number" formControlName="stockQty" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono" />
                </label>
                <label class="block font-medium text-zinc-700">
                  <span>Low Alert At</span>
                  <input type="number" formControlName="lowStockThreshold" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono" />
                </label>
                <label class="block font-medium text-zinc-700">
                  <span>Status</span>
                  <select formControlName="status" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2">
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="DRAFT">DRAFT</option>
                    <option value="INACTIVE">INACTIVE</option>
                  </select>
                </label>
              </div>
              <div class="rounded-lg border border-zinc-200 bg-zinc-50/70 p-3 space-y-2.5">
                <div class="flex items-center gap-3">
                  <img
                    [src]="prodForm.controls.desktopImage.value || '/src/assets/images/product_panjabi_navy_1795042507249.jpg'"
                    alt="Product preview"
                    referrerpolicy="no-referrer"
                    class="h-14 w-14 rounded-lg border border-zinc-200 bg-white object-cover shrink-0"
                  />
                  <div class="min-w-0 flex-1 space-y-1.5">
                    <div class="flex flex-wrap items-center gap-2">
                      <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-zinc-950 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800">
                        <mat-icon class="!text-[15px] !w-4 !h-4" [class.animate-spin]="uploadingImage()">
                          {{ uploadingImage() ? 'progress_activity' : 'add_a_photo' }}
                        </mat-icon>
                        <span>
                          {{ uploadingImage() ? i18n.bi('Compressing...', 'কম্প্রেস হচ্ছে...') : i18n.bi('Upload Photo (Auto-Compress)', 'ছবি আপলোড (অটো-কম্প্রেস)') }}
                        </span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          class="hidden"
                          [disabled]="uploadingImage()"
                          (change)="onProductImageSelected($event)"
                        />
                      </label>
                      @if (uploadStatsNote()) {
                        <span class="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                          {{ uploadStatsNote() }}
                        </span>
                      }
                    </div>
                    <p class="text-[11px] text-zinc-500">
                      {{ i18n.bi('Automatically resizes & optimizes JPG/PNG/WebP to WebP/JPEG up to 1200px.', 'JPG/PNG/WebP ছবি স্বয়ংক্রিয়ভাবে অপ্টিমাইজ করে আপলোড হবে।') }}
                    </p>
                  </div>
                </div>

                <label class="block font-medium text-zinc-700">
                  <span>Image Path / URL</span>
                  <input formControlName="desktopImage" class="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono" />
                </label>
                <div class="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    (click)="prodForm.controls.desktopImage.setValue('/src/assets/images/product_panjabi_navy_1795042507249.jpg')"
                    class="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[11px] hover:bg-zinc-100"
                  >
                    Panjabi Photo
                  </button>
                  <button
                    type="button"
                    (click)="prodForm.controls.desktopImage.setValue('/src/assets/images/product_watch_chronograph_1795042506793.jpg')"
                    class="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[11px] hover:bg-zinc-100"
                  >
                    Watch Photo
                  </button>
                  <button
                    type="button"
                    (click)="prodForm.controls.desktopImage.setValue('/src/assets/images/product_leather_bag_1795042507765.jpg')"
                    class="rounded border border-zinc-200 bg-white px-2 py-0.5 text-[11px] hover:bg-zinc-100"
                  >
                    Leather Bag Photo
                  </button>
                </div>
              </div>
              <label class="block font-medium text-zinc-700">
                <span>Description</span>
                <textarea rows="2" formControlName="description" class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2"></textarea>
              </label>
              <button
                type="submit"
                [disabled]="prodForm.invalid || uploadingImage()"
                class="w-full rounded-lg bg-zinc-950 py-2.5 font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                Save Product
              </button>
            </form>
          </div>
        </div>
      }

      <!-- BULK CSV PRODUCT IMPORT MODAL -->
      @if (showCsvModal()) {
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close CSV import modal" (click)="showCsvModal.set(false)" class="fixed inset-0 bg-black/50"></button>
          <div role="dialog" aria-modal="true" class="relative z-10 w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-zinc-200 bg-white p-6 shadow-xl space-y-4 text-xs">
            <div class="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3">
              <div>
                <h3 class="text-sm font-bold text-zinc-950">
                  {{ i18n.bi('Bulk CSV Product Import', 'বাল্ক CSV পণ্য ইমপোর্ট') }}
                </h3>
                <p class="text-[11px] text-zinc-500">
                  {{ i18n.bi('Upload or paste a spreadsheet CSV (up to 300 rows) to create categories & products in seconds.', 'একসাথে সর্বোচ্চ ৩০০টি পণ্য ও ক্যাটাগরি আপলোড করুন।') }}
                </p>
              </div>
              <div class="flex items-center gap-2">
                <button
                  type="button"
                  (click)="downloadSampleCsv()"
                  class="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-semibold text-zinc-800 hover:bg-zinc-100"
                >
                  <mat-icon class="!text-[15px] !w-4 !h-4">download</mat-icon>
                  <span>{{ i18n.bi('Download Sample CSV', 'স্যাম্পল CSV ডাউনলোড') }}</span>
                </button>
                <button type="button" (click)="showCsvModal.set(false)" class="text-zinc-400 hover:text-zinc-900">
                  <mat-icon>close</mat-icon>
                </button>
              </div>
            </div>

            <div class="grid gap-3 sm:grid-cols-2">
              <label class="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50/70 p-4 text-center hover:border-zinc-500">
                <mat-icon class="!text-[24px] text-zinc-700">upload_file</mat-icon>
                <span class="font-semibold text-zinc-900">{{ i18n.bi('Choose .CSV File', '.CSV ফাইল বাছুন') }}</span>
                <span class="text-[11px] text-zinc-500">
                  {{ csvFileName() || 'Columns: name, sku, category, regularPrice, salePrice, stockQty, desktopImage' }}
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  class="hidden"
                  (change)="onCsvFileSelected($event)"
                />
              </label>

              <label class="block font-medium text-zinc-700">
                <span>{{ i18n.bi('Or Paste CSV Content', 'অথবা CSV টেক্সট পেস্ট করুন') }}</span>
                <textarea
                  rows="4"
                  [value]="csvRawText()"
                  (input)="onCsvTextInput($any($event.target).value)"
                  placeholder="name,sku,category,regularPrice,salePrice,stockQty&#10;Cotton Panjabi,PNJ-01,Fashion,2200,1850,40"
                  class="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono text-[11px]"
                ></textarea>
              </label>
            </div>

            @if (csvSummary(); as summary) {
              @if (summary.rows.length > 0) {
                <div class="space-y-2.5">
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex items-center gap-2">
                      <span class="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                        {{ summary.validCount }} {{ i18n.bi('Ready', 'সঠিক') }}
                      </span>
                      @if (summary.errorCount > 0) {
                        <span class="rounded-md border border-red-200 bg-red-50 px-2.5 py-1 font-semibold text-red-700">
                          {{ summary.errorCount }} {{ i18n.bi('Skipped / Needs Fix', 'ত্রুটিযুক্ত') }}
                        </span>
                      }
                    </div>
                    <span class="text-[11px] text-zinc-500">
                      {{ i18n.bi('Previewing parsed rows', 'পার্স করা সারিগুলোর প্রিভিউ') }} ({{ summary.rows.length }})
                    </span>
                  </div>

                  <div class="max-h-64 overflow-auto rounded-lg border border-zinc-200">
                    <table class="w-full text-left text-[11px]">
                      <thead class="sticky top-0 border-b border-zinc-200 bg-zinc-50 text-zinc-600">
                        <tr>
                          <th class="px-3 py-2 font-medium">#</th>
                          <th class="px-3 py-2 font-medium">Name</th>
                          <th class="px-3 py-2 font-medium">SKU</th>
                          <th class="px-3 py-2 font-medium">Category</th>
                          <th class="px-3 py-2 font-medium text-right">Reg / Sale</th>
                          <th class="px-3 py-2 font-medium text-right">Stock</th>
                          <th class="px-3 py-2 font-medium">Validation</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-zinc-100">
                        @for (r of summary.rows; track r.rowNumber) {
                          <tr [class]="r.valid ? '' : 'bg-red-50/40'">
                            <td class="px-3 py-2 font-mono text-zinc-500">{{ r.rowNumber }}</td>
                            <td class="px-3 py-2 font-medium text-zinc-950">{{ r.name || '—' }}</td>
                            <td class="px-3 py-2 font-mono text-zinc-600">{{ r.sku || 'AUTO' }}</td>
                            <td class="px-3 py-2 text-zinc-700">{{ r.categoryName }}</td>
                            <td class="px-3 py-2 text-right font-mono tabular-nums">৳{{ r.regularPrice }} / ৳{{ r.salePrice }}</td>
                            <td class="px-3 py-2 text-right font-mono tabular-nums">{{ r.stockQty }}</td>
                            <td class="px-3 py-2">
                              @if (r.valid) {
                                <span class="font-semibold text-emerald-700">Ready</span>
                              } @else {
                                <span class="font-medium text-red-600">{{ r.errors.join(', ') }}</span>
                              }
                            </td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              } @else {
                <div class="rounded-lg border border-dashed border-zinc-200 p-6 text-center text-zinc-500">
                  {{ i18n.bi('Select a CSV file or paste rows to preview validation results.', 'ভ্যালিডেশন প্রিভিউ দেখতে CSV ফাইল বাছুন বা পেস্ট করুন।') }}
                </div>
              }
            }

            <div class="flex flex-wrap items-center justify-end gap-2 border-t border-zinc-100 pt-3">
              <button
                type="button"
                (click)="showCsvModal.set(false)"
                class="rounded-lg border border-zinc-200 px-4 py-2 font-medium text-zinc-700 hover:bg-zinc-50"
              >
                {{ i18n.bi('Cancel', 'বাতিল') }}
              </button>
              <button
                type="button"
                (click)="submitBulkCsvImport()"
                [disabled]="csvImporting() || csvSummary().validCount === 0"
                class="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
              >
                <mat-icon class="!text-[16px] !w-4 !h-4" [class.animate-spin]="csvImporting()">
                  {{ csvImporting() ? 'progress_activity' : 'publish' }}
                </mat-icon>
                <span>
                  {{
                    csvImporting()
                      ? i18n.bi('Importing...', 'ইমপোর্ট হচ্ছে...')
                      : i18n.bi('Import ' + csvSummary().validCount + ' Valid Products', csvSummary().validCount + 'টি পণ্য ইমপোর্ট করুন')
                  }}
                </span>
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class AdminProductsPage {
  readonly tenantAdmin = inject(TenantAdminService);
  readonly saas = inject(SaasStoreService);
  readonly i18n = inject(AdminI18nService);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly formBuilder = inject(FormBuilder);

  readonly tab = signal<'PRODUCTS' | 'CATEGORIES'>(
    this.route.snapshot.data['categories'] ? 'CATEGORIES' : 'PRODUCTS',
  );
  readonly searchQuery = signal('');
  readonly showProductModal = signal(false);
  readonly editingId = signal<string | undefined>(undefined);
  readonly uploadingImage = signal(false);
  readonly uploadStatsNote = signal<string | null>(null);

  readonly showCsvModal = signal(false);
  readonly csvFileName = signal<string | null>(null);
  readonly csvRawText = signal('');
  readonly csvImporting = signal(false);
  readonly csvSummary = computed<ParsedProductImportSummary>(() => parseProductImportCsv(this.csvRawText()));

  readonly prodForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required]],
    categoryId: [''],
    sku: [''],
    purchaseCost: [500, [Validators.required, Validators.min(0)]],
    regularPrice: [1200, [Validators.required, Validators.min(0)]],
    salePrice: [990, [Validators.required, Validators.min(0)]],
    stockQty: [25, [Validators.required, Validators.min(0)]],
    lowStockThreshold: [5, [Validators.required, Validators.min(0)]],
    desktopImage: ['/src/assets/images/product_panjabi_navy_1795042507249.jpg'],
    description: [''],
    status: ['ACTIVE' as 'ACTIVE' | 'DRAFT' | 'INACTIVE'],
  });

  readonly catForm = this.formBuilder.nonNullable.group({
    name: ['', [Validators.required]],
  });

  readonly filteredProducts = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.tenantAdmin.products().filter(
      (p) => !q || p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q),
    );
  });

  openNewProduct(): void {
    this.editingId.set(undefined);
    this.uploadStatsNote.set(null);
    this.prodForm.reset({
      name: '',
      categoryId: this.tenantAdmin.categories()[0]?.id ?? '',
      sku: `SKU-${Date.now().toString().slice(-4)}`,
      purchaseCost: 600,
      regularPrice: 1500,
      salePrice: 1290,
      stockQty: 20,
      lowStockThreshold: 5,
      desktopImage: '/src/assets/images/product_panjabi_navy_1795042507249.jpg',
      description: '',
      status: 'ACTIVE',
    });
    this.showProductModal.set(true);
  }

  editProduct(p: StoreProduct): void {
    this.editingId.set(p.id);
    this.uploadStatsNote.set(null);
    this.prodForm.patchValue({
      name: p.name,
      categoryId: p.categoryId ?? '',
      sku: p.sku ?? '',
      purchaseCost: p.purchaseCost,
      regularPrice: p.regularPrice,
      salePrice: p.salePrice,
      stockQty: p.stockQty,
      lowStockThreshold: p.lowStockThreshold ?? 5,
      desktopImage: p.desktopImage ?? '',
      description: p.description ?? '',
      status: p.status,
    });
    this.showProductModal.set(true);
  }

  async onProductImageSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (input) input.value = '';
    if (!file) return;
    const tenantId = this.saas.activeTenant()?.id;
    if (!tenantId) {
      this.toast.show('Store missing', 'Select an active store before uploading photos.', 'warning');
      return;
    }

    this.uploadingImage.set(true);
    try {
      const token = await this.tenantAdmin.getAuthBearer();
      const uploaded = await uploadCompressedImageForTenant({
        tenantId,
        file,
        bearerToken: token,
      });
      this.prodForm.controls.desktopImage.setValue(uploaded.url);
      const origKb = Math.max(1, Math.round(uploaded.originalBytes / 1024));
      const compKb = Math.max(1, Math.round(uploaded.compressedBytes / 1024));
      this.uploadStatsNote.set(`${origKb} KB → ${compKb} KB (${uploaded.width}×${uploaded.height})`);
      this.toast.show('Photo uploaded & optimized', `${origKb} KB → ${compKb} KB`, 'success');
    } catch (err) {
      this.toast.show(
        'Upload failed',
        err instanceof Error ? err.message : 'Unable to upload product photo.',
        'danger',
      );
    } finally {
      this.uploadingImage.set(false);
    }
  }

  openCsvModal(): void {
    this.csvFileName.set(null);
    this.csvRawText.set('');
    this.showCsvModal.set(true);
  }

  downloadSampleCsv(): void {
    downloadSampleProductCsv();
    this.toast.show('Sample CSV downloaded', 'ecomsentrix-sample-products.csv', 'success');
  }

  async onCsvFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement | null;
    const file = input?.files?.[0];
    if (input) input.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      this.toast.show('CSV too large', 'Please keep CSV files under 2 MB (max 300 rows).', 'warning');
      return;
    }
    this.csvFileName.set(file.name);
    const text = await file.text();
    this.csvRawText.set(text);
  }

  onCsvTextInput(text: string): void {
    this.csvRawText.set(text);
  }

  async submitBulkCsvImport(): Promise<void> {
    const summary = this.csvSummary();
    if (summary.validCount === 0 || this.csvImporting()) return;
    this.csvImporting.set(true);
    try {
      const result = await this.tenantAdmin.bulkImportProducts(summary.rows);
      this.showCsvModal.set(false);
      this.toast.show(
        this.i18n.bi('CSV import completed', 'CSV ইমপোর্ট সম্পন্ন হয়েছে'),
        `${result.imported} products added${result.createdCategories > 0 ? ` · ${result.createdCategories} new categories` : ''}`,
        'success',
      );
    } catch (err) {
      this.toast.show(
        'CSV import failed',
        err instanceof Error ? err.message : 'Unable to import products.',
        'danger',
      );
    } finally {
      this.csvImporting.set(false);
    }
  }

  async submitProduct(): Promise<void> {
    if (this.prodForm.invalid) return;
    const v = this.prodForm.getRawValue();
    const cat = this.tenantAdmin.categories().find((c) => c.id === v.categoryId);
    await this.tenantAdmin.saveProduct({
      id: this.editingId(),
      name: v.name,
      categoryId: v.categoryId,
      categoryName: cat?.name ?? 'General',
      sku: v.sku,
      regularPrice: v.regularPrice,
      salePrice: v.salePrice,
      purchaseCost: v.purchaseCost,
      stockQty: v.stockQty,
      lowStockThreshold: v.lowStockThreshold,
      desktopImage: v.desktopImage,
      description: v.description,
      status: v.status,
    });
    this.showProductModal.set(false);
    this.toast.show('Product saved', v.name, 'success');
  }

  async bumpStock(p: StoreProduct, delta: number): Promise<void> {
    await this.tenantAdmin.quickUpdateStock(p, p.stockQty + delta);
    this.toast.show('Stock updated', `${p.name} → ${Math.max(0, p.stockQty + delta)}`, 'default');
  }

  async addCategory(): Promise<void> {
    if (this.catForm.invalid) return;
    const name = this.catForm.controls.name.value;
    await this.tenantAdmin.saveCategory(name);
    this.catForm.reset({ name: '' });
    this.toast.show('Category added', name, 'success');
  }
}
