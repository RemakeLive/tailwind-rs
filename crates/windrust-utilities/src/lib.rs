//! Registry and semantic lowering for the initial utility set.
//!
//! Utility lowering produces declarations and an escaped class selector. Variants are applied by
//! the separate `windrust-variants` crate.

#![forbid(unsafe_code)]
#![deny(missing_docs)]

mod definitions;
mod registry;
mod resolve;
mod values;

pub use definitions::{
    ArbitraryPolicy, ColorKind, CssProperty, Dimension, FilterKind, MaskGradient, MaskKind,
    MaskStop, ModifierKind, ModifierSchema, NegativePolicy, SpacingEdge, Stability,
    TransformOperation, UtilityCategory, UtilityDefinition, UtilityDescriptor, UtilityExample,
    UtilityId, ValueNamespace, ValueSchema,
};
pub use registry::{RegistryError, UtilityRegistry};
pub use resolve::{resolve, ResolvedUtility, ResolvedValue, UtilityError, UtilityErrorKind};
pub use values::escape_class_selector;

#[cfg(test)]
mod tests;
