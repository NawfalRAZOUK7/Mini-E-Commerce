# 1. Overview

## Context

University associations sell merchandise (hoodies, mugs, stickers, event tickets) to students. Today this is done by hand (messages, forms, cash). **Mini E-Commerce** gives them a simple online shop.

This project is the A3 DevOps project of the Master in Computer Science (UPPA). The application is the support; the goal is to show a complete DevOps workflow around it.

## Goals

| Type | Goal |
|---|---|
| Functional | Let students browse products, fill a cart and place a (simulated) order. Let associations manage their products and see orders. |
| Technical | NestJS API + Vue.js frontend + MySQL with migrations, fully containerized with Docker Compose. |
| DevOps | Git workflow with branches and PRs, CI/CD pipeline, automated tests (unit, integration, e2e), monitoring with Prometheus and Grafana. |

## Scope

**In scope**

- Product catalog and product details
- Local cart (browser only)
- Customer accounts (register, log in)
- Simulated checkout and order history
- Admin product management and order list

**Out of scope**

- Real payment (no card data is collected or stored)
- Shipping, invoices, emails
- Multiple associations / multi-shop
- Product categories, search and promotions (possible extensions)

## Actors

| Actor | Description |
|---|---|
| **Visitor** | Not logged in. Can browse products, fill a local cart, register or log in. |
| **Customer** | Registered and logged in. Everything a visitor can do, plus checkout and order history. |
| **Admin** | Association member. Manages products and sees all orders. Created by seed (no public admin sign-up). |
