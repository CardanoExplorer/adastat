<template>
  <PageError v-if="state.errorCode" :code="state.errorCode" />
  <template v-else-if="data && summary">
    <div class="grid grid-cols-1 gap-7 text-s sm:grid-cols-2 sm:gap-x-3 sm:gap-y-5 md:gap-x-4 xl:grid-cols-4">
      <div class="relative order-1 min-w-0">
        <h1 class="text-2xl font-medium">
          {{ t('transaction') }}
          <span class="whitespace-nowrap">
            <span :class="getRatioColor(data.utilization ?? 1)">{{ blockNumber(data) }}</span>
            <span class="mx-1 font-light opacity-50">#</span>{{ formatNumber(data.block_index) }}
          </span>
        </h1>
        <div class="grid min-h-60 pt-2 pb-px">
          <MatterTx :key="data.hash" :data="data" />
        </div>
      </div>

      <VCard class="order-3 min-w-0" dark>
        <DataGridSection class="-mt-1">
          <DataGridSectionRow title="time">
            <time :datetime="new Date(data.time * 1000).toISOString()" class="text-amber-700 dark:text-orange-300">{{
              formatDateTime(data.time)
            }}</time>
          </DataGridSectionRow>
          <DataGridSectionRow title="assurance_level">
            <span
              class="rounded-xs px-1 font-sans text-3xs leading-5 tracking-wider"
              :class="assuranceColors[summary.assurance]">
              {{ t(summary.assurance) }}
            </span>
          </DataGridSectionRow>
          <DataGridSectionRow title="slot">{{ formatNumber(data.slot_no) }}</DataGridSectionRow>
          <DataGridSectionRow title="epoch">
            <PageLink
              v-if="data.epoch_no !== null"
              :to="{ name: 'epoch', params: { id: data.epoch_no } }"
              class="text-sky-500 underline dark:text-cyan-400"
              >{{ formatNumber(data.epoch_no) }}</PageLink
            >
            <template v-else>–</template>
          </DataGridSectionRow>
          <DataGridSectionRow title="slot.epoch">{{ formatNumber(data.epoch_slot_no) }}</DataGridSectionRow>
          <DataGridSectionRow title="size">{{
            data.epoch_no === null ? '–' : formatBytes(data.size)
          }}</DataGridSectionRow>
          <DataGridSectionRow title="utilization">
            <PercentFilled v-if="data.utilization !== null" :ratio="data.utilization" class="my-0.5" />
            <template v-else>–</template>
          </DataGridSectionRow>
          <DataGridSectionRow title="metadata.size">{{ formatBytes(summary.metadataSize) }}</DataGridSectionRow>
          <DataGridSectionRow title="script.size">{{ formatBytes(data.script_size) }}</DataGridSectionRow>
          <DataGridSectionRow title="block">
            <PageLink :to="{ name: 'block', params: { id: data.block_hash } }" class="max-w-30 min-w-0">
              <TextTruncate
                :text="data.block_hash"
                :copy="data.block_hash"
                class="text-sky-500 *:underline dark:text-cyan-400" />
            </PageLink>
          </DataGridSectionRow>
        </DataGridSection>
      </VCard>
      <VCard class="order-3 min-w-0" dark>
        <DataGridSection class="-mt-1">
          <DataGridSectionRow title="input.sum"><FormattedAmount :value="summary.inputSum" /></DataGridSectionRow>
          <DataGridSectionRow title="reward.withdrawal"
            ><FormattedAmount :value="summary.withdrawalSum"
          /></DataGridSectionRow>
          <DataGridSectionRow title="output.sum"><FormattedAmount :value="data.out_sum" /></DataGridSectionRow>
          <DataGridSectionRow title="amount"><FormattedAmount :value="data.amount" /></DataGridSectionRow>
          <DataGridSectionRow title="fee"><FormattedAmount :value="data.fee" /></DataGridSectionRow>
          <DataGridSectionRow title="treasury.donation"
            ><FormattedAmount :value="data.treasury_donation"
          /></DataGridSectionRow>
          <DataGridSectionRow title="deposit"><FormattedAmount :value="summary.deposits" /></DataGridSectionRow>
          <DataGridSectionRow title="refund"><FormattedAmount :value="summary.refunds" /></DataGridSectionRow>
          <DataGridSectionRow title="minting">{{ formatNumber(summary.minted) }}</DataGridSectionRow>
          <DataGridSectionRow title="burning">{{ formatNumber(summary.burned) }}</DataGridSectionRow>
        </DataGridSection>
      </VCard>
      <VCard class="order-3 min-w-0" dark>
        <DataGridSection class="-mt-1">
          <DataGridSectionRow title="inputs">{{ formatNumber(data.inputs.rows.length) }}</DataGridSectionRow>
          <DataGridSectionRow title="reward.withdrawals">{{
            formatNumber(data.withdrawals.rows.length)
          }}</DataGridSectionRow>
          <DataGridSectionRow title="outputs">{{ formatNumber(data.outputs.rows.length) }}</DataGridSectionRow>
          <DataGridSectionRow title="tokens">{{ formatNumber(summary.tokens.length) }}</DataGridSectionRow>
          <DataGridSectionRow title="certificates">{{ formatNumber(data.certificate) }}</DataGridSectionRow>
          <DataGridSectionRow title="metadata.labels">{{ formatNumber(data.metadata.rows.length) }}</DataGridSectionRow>
          <DataGridSectionRow title="scripts">{{ formatNumber(summary.scripts) }}</DataGridSectionRow>
          <DataGridSectionRow title="datums">{{ formatNumber(summary.datums) }}</DataGridSectionRow>
          <DataGridSectionRow title="redeemers">{{ formatNumber(data.redeemer.rows.length) }}</DataGridSectionRow>
        </DataGridSection>
      </VCard>

      <div class="order-2 min-w-0 sm:order-4 sm:col-span-2 sm:mt-4 md:mt-5 xl:col-span-4">
        <DataGridSectionHeader class="mb-2 w-fit">
          <span aria-hidden="true" class="mr-1.5 text-sm leading-3.5 opacity-50">#</span>
          {{ t('transaction.hash') }}
        </DataGridSectionHeader>
        <div class="flex w-fit max-w-full items-center gap-1 font-alt text-sm">
          <TextTruncate
            :text="data.hash"
            class="text-slate-600 dark:text-gray-300"
            highlight="font-medium text-amber-700 dark:text-amber-400" />
          <CopyToClipboard :text="data.hash" class="size-5 p-1" />
        </div>
        <TransactionProof v-if="data.poe" :key="data.hash" :proof="data.poe" :transaction-hash="data.hash" />
      </div>
    </div>

    <VTabs
      class="mt-10"
      :tabs="orderedTabs"
      :tab="tab"
      :loading-tab="loadingTab"
      :label="t('transaction') + ' ' + data.hash"
      @reorder="changeTabOrder"
      @select="changeTab($event).catch(console.error)">
      <template #summary>
        <TransactionTabContent :state="state" empty="search.not_found">
          <article
            v-for="(row, index) of rowsFor('summary')"
            :key="row.id"
            :data-first-record="index === 0 ? '' : undefined"
            class="mt-5 text-sm">
            <div class="flex w-fit max-w-full items-center gap-1 p-2 sm:px-4">
              <span class="shrink-0 font-light opacity-70">{{ t(row.stake ? 'account.stake' : 'address') }}</span>
              <PageLink :to="{ name: row.stake ? 'account' : 'address', params: { id: row.id } }" class="min-w-0">
                <TextTruncate :text="row.id" class="text-sky-500 *:underline dark:text-cyan-400" />
              </PageLink>
              <CopyToClipboard :text="row.id" class="size-5 p-1" />
            </div>
            <div
              class="flex gap-2 rounded-lg bg-white/60 p-2 hover:bg-fuchsia-100/30 sm:gap-4 sm:p-4 dark:bg-gray-800/30 dark:hover:bg-gray-700/20">
              <AccountActivityIcon :type="row.type" />
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-1">
                  {{ t(`summary.${row.type}`) }}
                  <span v-for="cert of row.certificates" :key="cert" class="rounded-xs bg-sky-500/50 px-1 text-2xs">{{
                    t(`summary.${cert}`)
                  }}</span>
                </div>
                <FormattedAmount
                  :value="row.amount"
                  sign
                  class="mt-1 block font-alt wrap-anywhere opacity-90"
                  :class="row.amount < 0n ? 'text-down-600 dark:text-down-400' : 'text-up-600 dark:text-up-400'" />
                <TransactionTokens
                  v-if="row.tokens.length"
                  class="mt-1"
                  :tokens="row.tokens"
                  signed
                  :expanded="expanded(row.id)"
                  @toggle="toggleExpandedRow(state, row.id)" />
              </div>
            </div>
          </article>
        </TransactionTabContent>
      </template>

      <template #inputs>
        <TransactionTabContent :state="state" empty="transaction.no_inputs">
          <DataList v-bind="table('inputs')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #address="{ row }"><DataListHolder :bech32="row.address" /></template>
            <template #account="{ row }">
              <DataListHolder :bech32="row.stake_bech32" :base16="row.stake_base16" />
            </template>
            <template #amount="{ row }"><FormattedAmount :value="row.amount" /></template>
            <template #tokens="{ row }">
              <TransactionTokens
                :tokens="row.tokens.rows"
                :expanded="expanded('inputs:' + row.index)"
                @toggle="toggleExpandedRow(state, 'inputs:' + row.index)" />
            </template>
            <template #utxo="{ row }">
              <div class="flex items-baseline">
                <PageLink :to="{ name: 'transaction', params: { id: row.utxo_hash } }" class="w-40 max-w-[30vw]">
                  <TextTruncate
                    :text="row.utxo_hash"
                    :copy="row.utxo_hash"
                    class="text-sky-500 *:underline dark:text-cyan-400" />
                </PageLink>
                <span class="mx-0.5 font-light opacity-50">#</span>{{ row.utxo_index }}
              </div>
            </template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #outputs>
        <TransactionTabContent :state="state" empty="transaction.no_outputs">
          <DataList v-bind="table('outputs')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #address="{ row }"><DataListHolder :bech32="row.address" /></template>
            <template #account="{ row }">
              <DataListHolder :bech32="row.stake_bech32" :base16="row.stake_base16" />
            </template>
            <template #amount="{ row }"><FormattedAmount :value="row.amount" /></template>
            <template #tokens="{ row }">
              <TransactionTokens
                :tokens="row.tokens.rows"
                :expanded="expanded('outputs:' + row.index)"
                @toggle="toggleExpandedRow(state, 'outputs:' + row.index)" />
            </template>
            <template #datum="{ row }">
              <div v-if="row.data_hash" class="w-40 max-w-[30vw]">
                <TextTruncate :text="row.data_hash" :copy="row.data_hash" />
              </div>
              <template v-else>–</template>
            </template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #withdrawals>
        <TransactionTabContent :state="state" empty="transaction.no_withdrawals">
          <DataList v-bind="table('withdrawals')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #account="{ row }">
              <DataListHolder :bech32="row.stake_bech32" :base16="row.stake_base16" />
            </template>
            <template #amount="{ row }"><FormattedAmount :value="row.amount" /></template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #tokens>
        <TransactionTabContent :state="state" empty="transaction.no_tokens">
          <DataList v-bind="table('tokens')" @sort="sort">
            <template #token="{ row }"><DataListToken :token="row" /></template>
            <template #quantity="{ row }">
              <FormattedAmount
                :value="row.quantity"
                :fraction-digits="row.decimals"
                symbol=""
                sign
                :class="
                  row.quantity < 0n
                    ? 'text-down-600 dark:text-down-400'
                    : row.quantity > 0n
                      ? 'text-up-600 dark:text-up-400'
                      : ''
                " />
            </template>
            <template v-for="field of tokenFields" :key="field" #[field]="{ row }">
              <PageLink
                :to="{ name: field === 'policy' ? 'policy' : 'token', params: { id: row[field] } }"
                class="block w-40 max-w-[30vw]"
                ><TextTruncate
                  :text="row[field]"
                  :copy="row[field]"
                  class="text-sky-500 *:underline dark:text-cyan-400"
              /></PageLink>
            </template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #metadata>
        <TransactionTabContent :state="state" empty="transaction.no_meta">
          <article
            v-for="(row, index) of rowsFor('metadata')"
            :key="row.key"
            :data-first-record="index === 0 ? '' : undefined"
            class="mt-5">
            <div class="mb-2 flex flex-wrap items-center gap-2 text-sm">
              <h2 class="font-medium">{{ t('label') }} {{ row.key }}</h2>
              <label class="inline-flex cursor-pointer items-center gap-1.5 text-xs"
                ><input
                  type="checkbox"
                  :checked="expanded('metadata' + row.key)"
                  @change="toggleExpandedRow(state, 'metadata' + row.key)" />{{ t('pretty_print') }}</label
              >
              <div class="ml-auto flex items-center gap-2">
                <DownloadButton :text="metadataText(row)" :filename="`label.${row.key}.json`" />
                <CopyToClipboard :text="metadataText(row)" class="size-5 p-1" />
              </div>
            </div>
            <pre
              class="max-w-full overflow-x-auto rounded-lg bg-sky-100/50 p-3 font-mono text-xs dark:bg-gray-800/50"
              :class="{ 'wrap-anywhere whitespace-pre-wrap': !expanded('metadata' + row.key) }"
              >{{ metadataText(row) }}</pre>
          </article>
        </TransactionTabContent>
      </template>

      <template #stake_keys>
        <TransactionTabContent :state="state" empty="transaction.no_stakekeys">
          <DataList v-bind="table('stake_keys')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #account="{ row }"
              ><DataListHolder :bech32="row.stake_bech32" :base16="row.stake_base16"
            /></template>
            <template #certificate="{ row }">
              <template v-if="row.kind === 'pool'">
                {{ t('pool.delegation') }}
                <div class="mt-1 text-lime-700 dark:text-lime-400">
                  <TooltipAmount :value="row.amount" />
                </div>
              </template>
              <template v-else-if="row.kind === 'drep'">{{ t('drep.delegation') }}</template>
              <DataListCertificate
                v-else
                :type="row.kind === 'reg' ? 'registration' : 'deregistration'"
                :amount="row.deposit_amount" />
            </template>
            <template #details="{ row }">
              <DataListDelegation
                v-if="row.kind === 'pool'"
                :to="{
                  hash: row.to_pool_hash,
                  bech32: row.to_pool_bech32,
                  name: row.to_pool_name,
                  ticker: row.to_pool_ticker,
                }"
                :from="
                  row.from_pool_hash && row.from_pool_bech32
                    ? {
                        hash: row.from_pool_hash,
                        bech32: row.from_pool_bech32,
                        name: row.from_pool_name,
                        ticker: row.from_pool_ticker,
                      }
                    : null
                " />
              <DataListDRep v-else-if="row.kind === 'drep'" :bech32="row.bech32" :name="row.given_name" />
            </template>
            <template #effective_date="{ row }">
              <DataListTime v-if="row.kind === 'pool'" :time="row.active_time" variant="last" />
              <template v-else>{{ t('immediately') }}</template>
            </template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #pools>
        <TransactionTabContent :state="state" empty="transaction.no_pools">
          <DataList v-bind="table('pools')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #pool="{ row }"
              ><DataListPool
                :name="row.pool_name"
                :bech32="row.pool_bech32"
                :hash="row.pool_hash"
                :ticker="row.pool_ticker"
            /></template>
            <template #certificate="{ row }">
              <DataListCertificate
                :type="'retiring_time' in row ? 'deregistration' : depositType(row.deposit_amount)"
                :amount="row.deposit_amount" />
            </template>
            <template #effective_date="{ row }">
              <DataListTime :time="'active_time' in row ? row.active_time : row.retiring_time" variant="last" />
            </template>
            <template #fees="{ row }">
              <template v-if="'fixed_cost' in row">
                <TooltipAmount :value="row.fixed_cost" />
                <template v-if="Number(row.margin) > 0">
                  + {{ formatUnit(formatNumber(Number(row.margin) * 100, 2), '%') }}</template
                >
              </template>
              <template v-else>–</template>
            </template>
            <template #reward_address="{ row }">
              <DataListHolder
                v-if="'reward_address_bech32' in row"
                :bech32="row.reward_address_bech32"
                :base16="row.reward_address_base16" />
              <template v-else>–</template>
            </template>
            <template #pledge="{ row }">
              <template v-if="'pledge' in row">
                <TooltipAmount :value="row.pledge" />
                <div v-if="row.owners.length" class="mt-1">
                  <button
                    type="button"
                    class="block underline decoration-dashed underline-offset-2"
                    :aria-expanded="expanded('owners' + row.index)"
                    @click="toggleExpandedRow(state, 'owners' + row.index)">
                    <span class="text-xs">
                      {{ expanded('owners' + row.index) ? t('show.less') : t('n.owner', row.owners.length) }}
                    </span>
                  </button>
                  <template v-if="expanded('owners' + row.index)">
                    <DataListHolder
                      v-for="owner of row.owners"
                      :key="owner.base16"
                      :bech32="owner.bech32"
                      :base16="owner.base16"
                      class="mt-2" />
                  </template>
                </div>
              </template>
              <template v-else>–</template>
            </template>
            <template #relays="{ row }">
              <template v-if="'relays' in row && row.relays.length">
                <div
                  v-for="relay of expanded('relays' + row.index) || row.relays.length <= 2
                    ? row.relays
                    : row.relays.slice(0, 1)"
                  :key="relay.relay + ':' + relay.port"
                  class="not-first:mt-1">
                  {{ relay.relay }}<span v-if="relay.port !== null">:{{ relay.port }}</span>
                </div>
                <button
                  v-if="row.relays.length > 2"
                  type="button"
                  class="mt-1 block underline decoration-dashed underline-offset-2"
                  :aria-expanded="expanded('relays' + row.index)"
                  @click="toggleExpandedRow(state, 'relays' + row.index)">
                  <span class="text-xs">
                    {{ expanded('relays' + row.index) ? t('show.less') : t('more.n', { n: row.relays.length - 1 }) }}
                  </span>
                </button>
              </template>
              <template v-else>–</template>
            </template>
            <template #meta="{ row }"
              ><DataListMeta v-if="'meta_url' in row" :url="row.meta_url" :hash="row.meta_hash" /><template v-else
                >–</template
              ></template
            >
          </DataList>
        </TransactionTabContent>
      </template>

      <template #dreps>
        <TransactionTabContent :state="state" empty="transaction.no_dreps">
          <DataList v-bind="table('dreps')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #drep="{ row }"><DataListDRep :bech32="row.bech32" :name="row.given_name" /></template>
            <template #certificate="{ row }"
              ><DataListCertificate :type="depositType(row.deposit_amount)" :amount="row.deposit_amount"
            /></template>
            <template #meta="{ row }"><DataListMeta :url="row.meta_url" :hash="row.meta_hash" /></template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #committee>
        <TransactionTabContent :state="state" empty="transaction.no_committee">
          <DataList v-bind="table('committee')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #member="{ row }">
              <div class="flex w-max max-w-52 items-center gap-2.5 font-sans md:max-w-60">
                <VImg :src="row.member?.image" alt="" class="size-10 rounded-md [&>svg]:size-full" />
                <TextTruncate
                  :text="row.member?.name?.trim() || row.cold_bech32"
                  :tail-length="row.member?.name?.trim() ? 0 : 6"
                  :copy="row.cold_bech32" />
              </div>
            </template>
            <template #certificate="{ row }">{{ t(row.hot_hash ? 'registration' : 'deregistration') }}</template>
            <template #key="{ row }">
              <div v-if="row.hot_hash && row.hot_bech32" class="flex w-40 max-w-[30vw] flex-col gap-1">
                <TextTruncate :text="row.hot_bech32" :copy="row.hot_bech32" />
                <TextTruncate :text="row.hot_hash" :copy="row.hot_hash" class="opacity-70" />
              </div>
              <template v-else>–</template>
            </template>
            <template #meta="{ row }"><DataListMeta :url="row.meta_url" :hash="row.meta_hash" /></template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #gov_actions>
        <TransactionTabContent :state="state" empty="transaction.no_gov_actions">
          <DataList v-bind="table('gov_actions')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #gov_action="{ row }">
              <PageLink :to="actionLink(data.hash, row.index)" class="block w-72 max-w-[30vw]">
                <TextTruncate
                  :text="row.title?.trim() || data.hash + '#' + row.index"
                  :tail-length="row.title?.trim() ? 0 : 6"
                  :copy="data.hash + '#' + row.index"
                  class="font-medium text-sky-500 *:underline dark:text-cyan-400" />
              </PageLink>
            </template>
            <template #type="{ row }">{{ t(`gov_action.type.${row.type}`) }}</template>
            <template #expiration="{ row }">
              <DataListTime
                :time="row.expiration_epoch !== null ? getEpochEndTime(row.expiration_epoch - 1) : null"
                variant="last" />
            </template>
            <template #deposit="{ row }"><TooltipAmount :value="row.deposit_amount" /></template>
            <template #reward_address="{ row }"
              ><DataListHolder :bech32="row.deposit_address_bech32" :base16="row.deposit_address_base16"
            /></template>
            <template #meta="{ row }"><DataListMeta :url="row.meta_url" :hash="row.meta_hash" /></template>
          </DataList>
        </TransactionTabContent>
      </template>

      <template #votes>
        <TransactionTabContent :state="state" empty="transaction.no_votes">
          <DataList v-bind="table('votes')" @sort="sort">
            <template #index="{ row }">{{ formatNumber(row.index) }}</template>
            <template #gov_action="{ row }">
              <PageLink :to="actionLink(row.ga_tx_hash, row.ga_index)" class="block w-72 max-w-[30vw]">
                <TextTruncate
                  :text="row.title?.trim() || row.ga_tx_hash + '#' + row.ga_index"
                  :tail-length="row.title?.trim() ? 0 : 6"
                  :copy="row.ga_tx_hash + '#' + row.ga_index"
                  class="font-medium text-sky-500 *:underline dark:text-cyan-400" />
              </PageLink>
            </template>
            <template #role="{ row }">{{
              t(row.voter_role === 'spo' ? 'pool' : row.voter_role === 'drep' ? 'drep' : 'cc_member')
            }}</template>
            <template #vote="{ row }"
              ><VoteLabel :vote="row.vote" :details="{ txHash: data.hash, txIndex: row.index, json: row.json }"
            /></template>
            <template #voter="{ row }">
              <DataListPool
                v-if="row.voter_role === 'spo'"
                :hash="row.voter"
                :bech32="row.bech32"
                :name="row.pool_name ?? null"
                :ticker="row.pool_ticker ?? null" />
              <DataListDRep v-else-if="row.voter_role === 'drep'" :bech32="row.bech32" :name="row.given_name" />
              <div v-else class="flex w-max max-w-52 items-center gap-2.5 font-sans md:max-w-60">
                <VImg :src="row.image" alt="" class="size-10 rounded-md [&>svg]:size-full" />
                <TextTruncate
                  :text="row.given_name?.trim() || row.bech32"
                  :tail-length="row.given_name?.trim() ? 0 : 6"
                  :copy="row.bech32" />
              </div>
            </template>
            <template #meta="{ row }"><DataListMeta :url="row.meta_url" :hash="row.meta_hash" /></template>
          </DataList>
        </TransactionTabContent>
      </template>
    </VTabs>

    <template v-if="data.previous || data.next">
      <hr class="mt-14 mb-12 h-px border-none bg-linear-to-r from-10% via-gray-500 via-50% to-90%" />
      <nav :aria-label="t('transactions')" class="flex items-center justify-between gap-4 text-sm">
        <template v-for="dir of directions" :key="dir">
          <PageLink
            v-if="data[dir]"
            :to="{ name: 'transaction', params: { id: data[dir].hash } }"
            class="flex min-w-0 items-center opacity-90 hover:opacity-100"
            :class="{ 'ml-auto flex-row-reverse text-right': dir === 'next' }">
            <span aria-hidden="true" class="w-5 shrink-0 text-xl opacity-60">{{ dir === 'previous' ? '⟨' : '⟩' }}</span>
            <div class="grid w-40 min-w-0">
              {{ t(dir) }}
              <TextTruncate
                :text="data[dir].hash"
                :copy="data[dir].hash"
                class="font-medium text-sky-500 *:underline dark:text-cyan-400" />
            </div>
          </PageLink>
        </template>
      </nav>
    </template>
  </template>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'

import KeyIcon from '@/assets/icons/key.svg?component'
import LoupeIcon from '@/assets/icons/loupe.svg?component'
import MenuActionsIcon from '@/assets/icons/menu_actions.svg?component'
import MenuDRepsIcon from '@/assets/icons/menu_dreps.svg?component'
import MenuHoldersIcon from '@/assets/icons/menu_holders.svg?component'
import MenuPoolsIcon from '@/assets/icons/menu_pools.svg?component'
import MenuTokensIcon from '@/assets/icons/menu_tokens.svg?component'
import VotesIcon from '@/assets/icons/votes.svg?component'
import WalletInIcon from '@/assets/icons/wallet_in.svg?component'
import WalletOutIcon from '@/assets/icons/wallet_out.svg?component'
import WalletRewardIcon from '@/assets/icons/wallet_reward.svg?component'

import { t, type I18nKey } from '@/i18n'
import { useNavigation } from '@/router/navigation'
import { getEpochEndTime } from '@/utils/epochs'
import { formatBytes, formatDateTime, formatNumber, formatUnit } from '@/utils/formatter'
import { type PageState, toggleExpandedRow } from '@/utils/page'
import {
  getTransactionSummary,
  type TransactionItemData,
  type TransactionRows,
  type TransactionTab,
  transactionTabSortKeys,
} from '@/utils/transaction-item'
import type { TransactionRow } from '@/utils/transactions'

import AccountActivityIcon from '@/components/AccountActivityIcon.vue'
import CopyToClipboard from '@/components/CopyToClipboard.vue'
import DataGridSection from '@/components/DataGridSection.vue'
import DataGridSectionHeader from '@/components/DataGridSectionHeader.vue'
import DataGridSectionRow from '@/components/DataGridSectionRow.vue'
import DataList from '@/components/DataList.vue'
import DataListCertificate from '@/components/DataListCertificate.vue'
import DataListDelegation from '@/components/DataListDelegation.vue'
import DataListDRep from '@/components/DataListDRep.vue'
import DataListHolder from '@/components/DataListHolder.vue'
import DataListMeta from '@/components/DataListMeta.vue'
import DataListPool from '@/components/DataListPool.vue'
import DataListTime from '@/components/DataListTime.vue'
import DataListToken from '@/components/DataListToken.vue'
import DownloadButton from '@/components/DownloadButton.vue'
import FormattedAmount from '@/components/FormattedAmount.vue'
import MatterTx from '@/components/MatterTx.vue'
import PageError from '@/components/PageError.vue'
import PercentFilled, { getRatioColor } from '@/components/PercentFilled.vue'
import TextTruncate from '@/components/TextTruncate.vue'
import TooltipAmount from '@/components/TooltipAmount.vue'
import TransactionProof from '@/components/TransactionProof.vue'
import TransactionTabContent from '@/components/TransactionTabContent.vue'
import TransactionTokens from '@/components/TransactionTokens.vue'
import VCard from '@/components/VCard.vue'
import VImg from '@/components/VImg.vue'
import VoteLabel from '@/components/VoteLabel.vue'
import VTabs, { type Tab } from '@/components/VTabs.vue'

const { state } = defineProps<{ state: PageState<TransactionItemData> & { tab?: TransactionTab } }>()
const { tab, loadingTab, tabOrder, changeTab, changeTabOrder, changeSort } = useNavigation()
const data = computed(() => state.data)
const summary = computed(() => data.value && getTransactionSummary(data.value))
const directions = ['previous', 'next'] as const
const tokenFields = ['policy', 'fingerprint'] as const
const assuranceColors = {
  high: 'bg-up-500/50 dark:bg-up-700',
  medium: 'bg-yellow-500/50 dark:bg-yellow-700',
  low: 'bg-down-500/50 dark:bg-down-700',
}
const tabs = [
  { id: 'summary', name: 'summary', icon: LoupeIcon },
  { id: 'inputs', name: 'inputs', icon: WalletInIcon },
  { id: 'withdrawals', name: 'withdrawals', icon: WalletRewardIcon },
  { id: 'outputs', name: 'outputs', icon: WalletOutIcon },
  { id: 'tokens', name: 'tokens', icon: MenuTokensIcon },
  { id: 'metadata', name: 'metadata', icon: () => h('span', { 'aria-hidden': true, class: 'text-lg' }, '{ }') },
  { id: 'stake_keys', name: 'stake_keys', icon: KeyIcon },
  { id: 'pools', name: 'pools', icon: MenuPoolsIcon },
  { id: 'dreps', name: 'dreps', icon: MenuDRepsIcon },
  { id: 'committee', name: 'committee', icon: MenuHoldersIcon },
  { id: 'gov_actions', name: 'gov_actions', icon: MenuActionsIcon },
  { id: 'votes', name: 'votes', icon: VotesIcon },
] satisfies Tab<TransactionTab>[]
const orderedTabs = computed(() => tabOrder.value.flatMap((id) => tabs.filter((tab) => tab.id === id)))
const columnIds = {
  inputs: ['index', 'address', 'account', 'amount', 'tokens', 'utxo'],
  withdrawals: ['index', 'account', 'amount'],
  outputs: ['index', 'address', 'account', 'amount', 'tokens', 'datum'],
  tokens: ['token', 'quantity', 'policy', 'fingerprint'],
  stake_keys: ['index', 'account', 'certificate', 'details', 'effective_date'],
  pools: ['index', 'pool', 'certificate', 'effective_date', 'fees', 'reward_address', 'pledge', 'relays', 'meta'],
  dreps: ['index', 'drep', 'certificate', 'meta'],
  committee: ['index', 'member', 'certificate', 'key', 'meta'],
  gov_actions: ['index', 'gov_action', 'type', 'expiration', 'deposit', 'reward_address', 'meta'],
  votes: ['index', 'voter', 'role', 'vote', 'gov_action', 'meta'],
} as const
type TableTab = keyof typeof columnIds
const rowsFor = <T extends TransactionTab>(id: T) =>
  (state.tab === id ? (state.rows ?? []) : []) as TransactionRows[T][number][]
const table = <T extends TableTab>(id: T) => ({
  view: `transaction.${id}`,
  caption: id,
  rows: rowsFor(id),
  cols: columnIds[id].map((field) => ({
    id: field,
    name: field === 'details' ? 'details' : (`table_cols.transaction.${id}.${field}` as I18nKey),
    sort: Object.hasOwn(transactionTabSortKeys[id], field),
  })),
  uniqueKey: (row: TransactionRows[T][number]) =>
    'fingerprint' in row ? row.fingerprint : 'kind' in row ? row.index + ':' + row.kind : String(row.index),
  sortKey: state.sorting?.key,
  sortDir: state.sorting?.dir,
  sortHandling: state.sortHandling,
})
const expanded = (key: string) => state.expandedRows?.has(key) ?? false
const metadataText = (row: TransactionRows['metadata'][number]) =>
  JSON.stringify(row.data, null, expanded('metadata' + row.key) ? 2 : undefined)
const blockNumber = (row: TransactionRow) => (row.epoch_no === null ? t('block.genesis') : formatNumber(row.block_no))
const depositType = (value: string | null) => {
  const amount = BigInt(value ?? 0)
  return amount > 0n ? 'registration' : amount < 0n ? 'deregistration' : 'update'
}
const actionLink = (hash: string, index: number) => ({
  name: 'gov_action',
  params: { id: hash + index.toString(16).padStart(2, '0') },
})
const sort = (key: string) => changeSort(state, key).catch(console.error)
</script>
