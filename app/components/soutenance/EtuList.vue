<script setup lang="ts">
import type { Stage } from '../../../shared/types/index'

const props = defineProps<{
  numEtu: string
  annee?: string
  tuteur?: { nom: string, prenom: string }
  etu?: { nom: string, prenom: string }
  entreprise?: string
  item?: Stage
}>()

async function navigateProfile() {
  await navigateTo(`/etudiants/${encodeURIComponent(props.numEtu)}`) // faire une redirection d'erreur
}

function nombreSemaines(
  dateDebut?: Date | string | null,
  dateFin?: Date | string | null
) {
  if (!dateDebut || !dateFin) return 0

  const duree = new Date(dateFin).getTime() - new Date(dateDebut).getTime()

  return Math.max(0, Math.ceil(duree / (7 * 24 * 60 * 60 * 1000)))
}
</script>

<template>
  <div class="grid grid-rows-1 grid-cols-6">
    <p>{{ etu?.prenom }}. {{ etu?.nom }}</p>
    <p>{{ annee }}</p> <!-- Changer pas l'annee d'étude (3eme anne, 2eme annee, etc...) -->
    <p>{{ entreprise }}</p>
    <p v-if="tuteur?.prenom != ''">
      {{ tuteur?.prenom }}. {{ tuteur?.nom }}
    </p>
    <p
      v-else
      class="text-mist-500/80"
    >
      <i>Libre</i>
    </p>
    <UModal
      scrollable
      title="Plus d'infos"
      :close="{
        color: 'primary',
        variant: 'outline',
        class: 'rounded-full' }"
    >
      <UIcon
        name="i-lucide-pencil"
        class="size-5 cursor-pointer hover:zoom-110 duration-300"
      />

      <template #body>
        <p>Vous retrouverez ci-dessous les informations relatives au stage de {{ item?.Inscription.Etudiant.prenom }} {{ item?.Inscription.Etudiant.nom }} <i class="text-mist-500/80">({{ item?.Inscription.Etudiant.numEtu }})</i>.</p>

        <USeparator
          label="Entreprise"
          class="mb-3 mt-3"
        />

        <div class="">
          <p>
            <b>Entreprise :</b> {{ item?.TuteurEntreprise.Entreprise.nom }} <i
              v-if="item?.TuteurEntreprise.Entreprise.siret"
              class="text-mist-500/80"
            >({{ item?.TuteurEntreprise.Entreprise.siret }})</i>
          </p>
          <p><b>Adresse :</b> {{ item?.TuteurEntreprise.Entreprise.adresse }}, {{ item?.TuteurEntreprise.Entreprise.codePostal }} {{ item?.TuteurEntreprise.Entreprise.ville }}</p>
          <p><b>Contact :</b> {{ item?.TuteurEntreprise.telephone }}</p>
          <p><b>Email :</b> {{ item?.TuteurEntreprise.email }}</p>
        </div>

        <USeparator
          label="Maitre stage"
          class="mb-3 mt-3"
        />

        <div class="grid grid-cols-2">
          <p><b>{{ item?.TuteurEntreprise.prenom }} {{ item?.TuteurEntreprise.nom }}</b></p>
          <p>{{ item?.TuteurEntreprise.telephone }}</p>
          <p>{{ item?.TuteurEntreprise.email }}</p>
        </div>

        <USeparator
          label="Tuteur de stage"
          class="mb-3 mt-3"
        />

        <div
          v-if="item?.Enseignant"
          class="grid grid-cols-2"
        >
          <p><b>{{ item?.Enseignant.prenom }} {{ item?.Enseignant.nom }}</b></p>
          <p>{{ item?.Enseignant.numEnseignant }}</p>
          <p>{{ item?.Enseignant.email }}</p>
        </div>
        <p
          v-else
          class="text-mist-500/80"
        >
          <i>Aucun enseignant attribué a cet étudiant</i>
        </p>

        <USeparator
          label="Stage"
          class="mb-3 mt-3"
        />

        <div class="">
          <p><b>{{ item?.titre }}</b></p>
          <p>{{ item?.description }}</p>
          <USeparator
            class="my-2"
            :ui="{ border: 'border-transparent' }"
          />
          <p> Du <i>{{ item?.dateDebut ? new Date(item.dateDebut).toLocaleDateString("fr-FR") : '' }}</i> au <i>{{ item?.dateFin ? new Date(item.dateFin).toLocaleDateString("fr-FR") : '' }}</i> ({{ nombreSemaines(item?.dateDebut, item?.dateFin) }} semaines)</p>
          <p class="text-red-500/80">
            <i>{{ (item?.confidentielle) ? "Ce stage est confidentiel" : "Ce stage n'est pas confidentiel" }}.</i>
          </p>
        </div>
      </template>
    </UModal>
    <UIcon
      name="i-lucide-chevron-right"
      class="size-5 cursor-pointer hover:zoom-110 duration-300"
      @click="navigateProfile"
    />
  </div>
</template>
