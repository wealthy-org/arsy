"use client";
import { PageHead } from "./parts";
import { Buyback, History, Moves } from "./VaultTabs";

export function ActivityView() {
  return (
    <>
      <PageHead title="Activity"><p>Every move the vault makes, what the rule did on past data, and buybacks.</p></PageHead>
      <section><History /></section>
      <section><Moves /></section>
      <section><Buyback /></section>
    </>
  );
}
