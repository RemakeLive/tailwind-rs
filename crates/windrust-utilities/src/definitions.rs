//! Utility definitions, descriptors and their stable semantic fingerprints.

use serde::Serialize;

/// Stable semantic identifier for a utility family.
#[derive(Clone, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub struct UtilityId(String);

impl UtilityId {
    /// Creates an identifier from a canonical family name.
    #[must_use]
    pub fn new(name: impl Into<String>) -> Self {
        Self(name.into())
    }

    /// Returns the identifier text.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// High-level semantic category used by tooling and generated documentation.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub enum UtilityCategory {
    /// Layout, display, position, overflow, and containment.
    Layout,
    /// Flexbox and grid behavior.
    FlexGrid,
    /// Margins, padding, gaps, and dimensions.
    SpacingSizing,
    /// Fonts, text, lists, and content.
    Typography,
    /// Backgrounds, gradients, borders, and outlines.
    BackgroundBorder,
    /// Shadows, opacity, filters, masks, and compositing.
    Effects,
    /// Transforms, transitions, and animations.
    TransformsTransitions,
    /// Pointer, scrolling, selection, and accessibility behavior.
    Interactivity,
    /// Table and SVG presentation.
    TablesSvg,
    /// New or browser-sensitive CSS features.
    ModernCss,
    /// User-provided extension.
    Custom,
}

/// Stability annotation exposed in capability manifests.
#[derive(Clone, Copy, Debug, Default, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub enum Stability {
    /// Supported native behavior.
    #[default]
    Stable,
    /// Implemented but browser or language behavior may evolve.
    Experimental,
    /// Retained for migration and not recommended for new code.
    Deprecated,
    /// Only enabled by an explicit compatibility profile.
    CompatibilityOnly,
}

/// Policy for a utility's negative marker.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub enum NegativePolicy {
    /// A negative marker is rejected.
    Unsupported,
    /// A negative marker is lowered by negating the resolved value.
    Allowed,
}

/// Policy for bracketed arbitrary values.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub enum ArbitraryPolicy {
    /// Bracketed values are rejected.
    Unsupported,
    /// Bracketed values are accepted after CSS safety validation.
    Allowed,
    /// Bracketed values are accepted and may carry a type hint.
    Typed,
}

/// Semantic kind of the value accepted after a utility modifier slash.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub enum ModifierKind {
    /// The utility does not accept a modifier.
    Unsupported,
    /// The modifier is a numeric value.
    Numeric,
    /// The modifier is a percentage value.
    Percentage,
    /// The modifier resolves through a theme namespace.
    ThemeBacked,
    /// The modifier is arbitrary validated CSS.
    Arbitrary,
    /// The modifier has utility-specific semantics.
    UtilitySpecific,
}

/// Theme/value namespace consulted by a functional utility.
#[derive(Clone, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub enum ValueNamespace {
    /// No theme lookup; values are validated CSS or keywords.
    Raw,
    /// Spacing tokens and numeric spacing scale values.
    Spacing,
    /// Color tokens.
    Color,
    /// Width tokens and spacing scale values.
    Width,
    /// Height tokens and spacing scale values.
    Height,
    /// Border-radius tokens.
    Radius,
    /// Font-family tokens.
    FontFamily,
    /// Font-size tokens.
    FontSize,
    /// Line-height tokens.
    LineHeight,
    /// Letter-spacing tokens.
    LetterSpacing,
    /// Box-shadow tokens.
    Shadow,
    /// Inset box-shadow tokens.
    InsetShadow,
    /// Text-shadow tokens.
    TextShadow,
    /// Transition duration tokens.
    Duration,
    /// Easing tokens.
    Ease,
    /// Z-index tokens.
    ZIndex,
    /// Numeric values.
    Number,
    /// CSS length values.
    Length,
    /// Numeric lengths rendered in pixels.
    PixelLength,
    /// Percentage values.
    Percentage,
    /// Integer values.
    Integer,
    /// A finite set of CSS keyword/value pairs.
    Keyword,
}

impl ValueNamespace {
    /// Returns the stable manifest name for this namespace.
    #[must_use]
    pub const fn as_str(&self) -> &'static str {
        match self {
            Self::Raw => "raw",
            Self::Spacing => "spacing",
            Self::Color => "color",
            Self::Width => "width",
            Self::Height => "height",
            Self::Radius => "radius",
            Self::FontFamily => "font-family",
            Self::FontSize => "font-size",
            Self::LineHeight => "line-height",
            Self::LetterSpacing => "letter-spacing",
            Self::Shadow => "shadow",
            Self::InsetShadow => "inset-shadow",
            Self::TextShadow => "text-shadow",
            Self::Duration => "duration",
            Self::Ease => "ease",
            Self::ZIndex => "z-index",
            Self::Number => "number",
            Self::Length => "length",
            Self::PixelLength => "pixel-length",
            Self::Percentage => "percentage",
            Self::Integer => "integer",
            Self::Keyword => "keyword",
        }
    }
}

/// Schema for a utility's primary value.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct ValueSchema {
    /// Value namespace or primitive type.
    pub namespace: ValueNamespace,
    /// Whether the value is required.
    pub required: bool,
    /// Whether arbitrary bracketed values are accepted.
    pub arbitrary: ArbitraryPolicy,
    /// Finite named values accepted directly by the utility, when applicable.
    pub allowed_values: Vec<String>,
    /// Short human-readable description.
    pub description: String,
}

impl ValueSchema {
    /// Creates a value schema.
    #[must_use]
    pub fn new(namespace: ValueNamespace, required: bool, arbitrary: ArbitraryPolicy) -> Self {
        Self {
            namespace,
            required,
            arbitrary,
            allowed_values: Vec::new(),
            description: String::new(),
        }
    }

    /// Adds the finite named values accepted by the schema.
    #[must_use]
    pub fn with_allowed_values<I, S>(mut self, values: I) -> Self
    where
        I: IntoIterator<Item = S>,
        S: Into<String>,
    {
        self.allowed_values = values.into_iter().map(Into::into).collect();
        self
    }

    /// Adds a description to the schema.
    #[must_use]
    pub fn with_description(mut self, description: impl Into<String>) -> Self {
        self.description = description.into();
        self
    }
}

/// Schema for a utility modifier after `/`.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct ModifierSchema {
    /// Whether the modifier may be omitted.
    pub supported: bool,
    /// Whether the modifier must be present for this utility family.
    pub required: bool,
    /// Accepted modifier value kind.
    pub namespace: ValueNamespace,
    /// Semantic kind of the modifier value.
    pub kind: ModifierKind,
    /// Whether arbitrary bracketed modifier values are accepted.
    pub arbitrary: ArbitraryPolicy,
    /// Short human-readable description.
    pub description: String,
}

impl ModifierSchema {
    /// Returns a schema for a utility with no modifier.
    #[must_use]
    pub fn unsupported() -> Self {
        Self {
            supported: false,
            required: false,
            namespace: ValueNamespace::Raw,
            kind: ModifierKind::Unsupported,
            arbitrary: ArbitraryPolicy::Unsupported,
            description: "Modifiers are not accepted by this utility family".to_owned(),
        }
    }

    /// Returns a schema for a supported modifier.
    #[must_use]
    pub fn optional(namespace: ValueNamespace, description: impl Into<String>) -> Self {
        let kind = modifier_kind_for_namespace(&namespace);
        Self {
            supported: true,
            required: false,
            namespace,
            kind,
            arbitrary: ArbitraryPolicy::Allowed,
            description: description.into(),
        }
    }

    /// Returns a schema for a required modifier with an explicit arbitrary-value policy.
    #[must_use]
    pub fn required(
        namespace: ValueNamespace,
        arbitrary: ArbitraryPolicy,
        description: impl Into<String>,
    ) -> Self {
        let kind = modifier_kind_for_namespace(&namespace);
        Self {
            supported: true,
            required: true,
            namespace,
            kind,
            arbitrary,
            description: description.into(),
        }
    }

    /// Returns a schema for a modifier with utility-specific semantics.
    #[must_use]
    pub fn utility_specific(description: impl Into<String>) -> Self {
        Self {
            supported: true,
            required: false,
            namespace: ValueNamespace::Raw,
            kind: ModifierKind::UtilitySpecific,
            arbitrary: ArbitraryPolicy::Allowed,
            description: description.into(),
        }
    }
}

fn modifier_kind_for_namespace(namespace: &ValueNamespace) -> ModifierKind {
    match namespace {
        ValueNamespace::Number
        | ValueNamespace::Integer
        | ValueNamespace::Length
        | ValueNamespace::PixelLength => ModifierKind::Numeric,
        ValueNamespace::Percentage => ModifierKind::Percentage,
        ValueNamespace::Raw | ValueNamespace::Keyword => ModifierKind::Arbitrary,
        ValueNamespace::Spacing
        | ValueNamespace::Color
        | ValueNamespace::Width
        | ValueNamespace::Height
        | ValueNamespace::Radius
        | ValueNamespace::FontFamily
        | ValueNamespace::FontSize
        | ValueNamespace::LineHeight
        | ValueNamespace::LetterSpacing
        | ValueNamespace::Shadow
        | ValueNamespace::InsetShadow
        | ValueNamespace::TextShadow
        | ValueNamespace::Duration
        | ValueNamespace::Ease
        | ValueNamespace::ZIndex => ModifierKind::ThemeBacked,
    }
}

/// A CSS property named in utility metadata.
#[derive(Clone, Debug, Eq, Ord, PartialEq, PartialOrd, Serialize)]
pub struct CssProperty(String);

impl CssProperty {
    /// Creates a CSS property metadata value.
    #[must_use]
    pub fn new(property: impl Into<String>) -> Self {
        Self(property.into())
    }

    /// Returns the property name.
    #[must_use]
    pub fn as_str(&self) -> &str {
        &self.0
    }
}

/// A deterministic utility documentation example.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct UtilityExample {
    /// Candidate text.
    pub candidate: String,
    /// Human-readable meaning.
    pub description: String,
}

/// Machine-readable metadata for one registered utility family.
#[derive(Clone, Debug, Eq, PartialEq, Serialize)]
pub struct UtilityDescriptor {
    /// Stable semantic utility identifier.
    pub id: UtilityId,
    /// Canonical and alias names accepted by the registry.
    pub names: Vec<String>,
    /// Semantic category.
    pub category: UtilityCategory,
    /// Human-readable description.
    pub description: String,
    /// Primary value schema.
    pub value_schema: ValueSchema,
    /// Modifier schema.
    pub modifier_schema: ModifierSchema,
    /// Negative marker policy.
    pub negative_policy: NegativePolicy,
    /// Arbitrary value policy.
    pub arbitrary_policy: ArbitraryPolicy,
    /// Theme namespaces used by the utility.
    pub theme_namespaces: Vec<String>,
    /// CSS properties this family may emit.
    pub emitted_properties: Vec<CssProperty>,
    /// Custom-property dependencies emitted or consumed by this family.
    pub dependencies: Vec<String>,
    /// Stable ordering group.
    pub ordering_group: u32,
    /// Deterministic examples.
    pub examples: Vec<UtilityExample>,
    /// Documentation key.
    pub docs_key: String,
    /// Stability status.
    pub stability: Stability,
}

/// The edge or axis affected by a spacing utility.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum SpacingEdge {
    /// All sides or the unqualified property.
    All,
    /// Horizontal sides.
    X,
    /// Vertical sides.
    Y,
    /// The top side.
    Top,
    /// The right side.
    Right,
    /// The bottom side.
    Bottom,
    /// The left side.
    Left,
    /// The logical inline-start side.
    Start,
    /// The logical inline-end side.
    End,
}

/// A dimension affected by a sizing utility.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum Dimension {
    /// The `width` property.
    Width,
    /// The `height` property.
    Height,
    /// The `min-width` property.
    MinWidth,
    /// The `max-width` property.
    MaxWidth,
    /// The `min-height` property.
    MinHeight,
    /// The `max-height` property.
    MaxHeight,
}

impl Dimension {
    pub(super) fn property(self) -> &'static str {
        match self {
            Self::Width => "width",
            Self::Height => "height",
            Self::MinWidth => "min-width",
            Self::MaxWidth => "max-width",
            Self::MinHeight => "min-height",
            Self::MaxHeight => "max-height",
        }
    }
}

/// The color property affected by a color utility.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum ColorKind {
    /// The `background-color` property.
    Background,
    /// The `color` property.
    Text,
    /// The `border-color` property.
    Border,
}

impl ColorKind {
    pub(super) fn property(self) -> &'static str {
        match self {
            Self::Background => "background-color",
            Self::Text => "color",
            Self::Border => "border-color",
        }
    }
}

/// A composable CSS filter function.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum FilterKind {
    /// The `blur()` filter function.
    Blur,
    /// The `brightness()` filter function.
    Brightness,
    /// The `contrast()` filter function.
    Contrast,
    /// The `grayscale()` filter function.
    Grayscale,
    /// The `hue-rotate()` filter function.
    HueRotate,
    /// The `invert()` filter function.
    Invert,
    /// The `opacity()` filter function.
    Opacity,
    /// The `saturate()` filter function.
    Saturate,
    /// The `sepia()` filter function.
    Sepia,
}

impl FilterKind {
    pub(super) fn function_name(self) -> &'static str {
        match self {
            Self::Blur => "blur",
            Self::Brightness => "brightness",
            Self::Contrast => "contrast",
            Self::Grayscale => "grayscale",
            Self::HueRotate => "hue-rotate",
            Self::Invert => "invert",
            Self::Opacity => "opacity",
            Self::Saturate => "saturate",
            Self::Sepia => "sepia",
        }
    }

    pub(super) fn variable_name(self, backdrop: bool) -> String {
        let prefix = if backdrop { "--tw-backdrop-" } else { "--tw-" };
        format!("{prefix}{}", self.function_name())
    }

    pub(super) fn value_is_optional(self) -> bool {
        matches!(self, Self::Blur | Self::Grayscale | Self::Invert | Self::Sepia)
    }
}

/// A composable CSS transform operation.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum TransformOperation {
    /// Uniform horizontal and vertical translation.
    Translate,
    /// Horizontal translation.
    TranslateX,
    /// Vertical translation.
    TranslateY,
    /// Z-axis translation.
    TranslateZ,
    /// Z-axis rotation.
    Rotate,
    /// X-axis rotation.
    RotateX,
    /// Y-axis rotation.
    RotateY,
    /// Z-axis rotation.
    RotateZ,
    /// Uniform horizontal and vertical scaling.
    Scale,
    /// Horizontal scaling.
    ScaleX,
    /// Vertical scaling.
    ScaleY,
    /// Z-axis scaling.
    ScaleZ,
    /// Uniform horizontal and vertical skewing.
    Skew,
    /// Horizontal skewing.
    SkewX,
    /// Vertical skewing.
    SkewY,
}

impl TransformOperation {
    pub(super) fn variables(self) -> &'static [&'static str] {
        match self {
            Self::Translate => &["--tw-translate-x", "--tw-translate-y"],
            Self::TranslateX => &["--tw-translate-x"],
            Self::TranslateY => &["--tw-translate-y"],
            Self::TranslateZ => &["--tw-translate-z"],
            Self::Rotate | Self::RotateZ => &["--tw-rotate-z"],
            Self::RotateX => &["--tw-rotate-x"],
            Self::RotateY => &["--tw-rotate-y"],
            Self::Scale => &["--tw-scale-x", "--tw-scale-y"],
            Self::ScaleX => &["--tw-scale-x"],
            Self::ScaleY => &["--tw-scale-y"],
            Self::ScaleZ => &["--tw-scale-z"],
            Self::Skew => &["--tw-skew-x", "--tw-skew-y"],
            Self::SkewX => &["--tw-skew-x"],
            Self::SkewY => &["--tw-skew-y"],
        }
    }

    pub(super) fn is_angle(self) -> bool {
        matches!(
            self,
            Self::Rotate
                | Self::RotateX
                | Self::RotateY
                | Self::RotateZ
                | Self::Skew
                | Self::SkewX
                | Self::SkewY
        )
    }

    pub(super) fn is_scale(self) -> bool {
        matches!(self, Self::Scale | Self::ScaleX | Self::ScaleY | Self::ScaleZ)
    }
}

/// A mask gradient family targeted by a composable mask utility.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum MaskGradient {
    /// Linear mask gradient.
    Linear,
    /// Radial mask gradient.
    Radial,
    /// Conic mask gradient.
    Conic,
}

impl MaskGradient {
    pub(super) fn name(self) -> &'static str {
        match self {
            Self::Linear => "linear",
            Self::Radial => "radial",
            Self::Conic => "conic",
        }
    }
}

/// A mask gradient color stop.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum MaskStop {
    /// Starting stop.
    From,
    /// Ending stop.
    To,
}

impl MaskStop {
    pub(super) fn name(self) -> &'static str {
        match self {
            Self::From => "from",
            Self::To => "to",
        }
    }
}

/// A composable CSS mask operation.
#[derive(Clone, Copy, Debug, Eq, Ord, PartialEq, PartialOrd)]
pub enum MaskKind {
    /// Linear gradient angle or direction position.
    LinearPosition,
    /// Radial gradient size or complete shorthand input.
    RadialSize,
    /// Radial gradient center position.
    RadialPosition,
    /// Conic gradient angle.
    ConicPosition,
    /// A color or positional gradient stop.
    GradientStop {
        /// Target gradient family.
        gradient: MaskGradient,
        /// Stop updated by the utility.
        stop: MaskStop,
    },
    /// A color or positional edge-mask stop.
    EdgeStop {
        /// Edges updated by the utility.
        edges: &'static [&'static str],
        /// Stop updated by the utility.
        stop: MaskStop,
    },
}

/// A semantic utility definition registered under a family name.
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum UtilityDefinition {
    /// A fixed property/value pair such as `flex` or `hidden`.
    Static {
        /// CSS property name.
        property: String,
        /// CSS property value.
        value: String,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// The dual-purpose `flex` display and flex shorthand utility.
    Flex {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A fixed multi-declaration utility such as a gradient or transform preset.
    Composite {
        /// CSS declarations emitted in their authored order.
        declarations: Vec<(String, String)>,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A parameterized line-clamping utility.
    LineClamp {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A parameterized composable filter function.
    Filter {
        /// Filter function emitted by the utility.
        kind: FilterKind,
        /// Whether this utility writes `backdrop-filter` instead of `filter`.
        backdrop: bool,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A parameterized composable drop-shadow utility.
    DropShadow {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A parameterized composable transform operation.
    Transform {
        /// Transform operation emitted by the utility.
        operation: TransformOperation,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A composable ring width or color utility.
    Ring {
        /// Whether this utility writes ring-offset variables.
        offset: bool,
        /// Whether this utility writes inset-ring variables.
        inset: bool,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A padding or margin utility.
    Spacing {
        /// Whether the utility writes padding or margin.
        margin: bool,
        /// Sides affected by the utility.
        edge: SpacingEdge,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A sibling reverse-order custom property utility.
    Reverse {
        /// Custom property set to enable reversal.
        variable: String,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A gap utility.
    Gap {
        /// Sides/axes affected by the gap utility.
        edge: SpacingEdge,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A width or height utility.
    Size {
        /// Dimension affected by the utility.
        dimension: Dimension,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A color utility.
    Color {
        /// Color property affected by the utility.
        kind: ColorKind,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A border-radius utility.
    Radius {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// An `align-items` utility.
    AlignItems {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A `justify-content` utility.
    JustifyContent {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A `grid-template-columns` utility.
    GridColumns {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A directional border-width utility.
    BorderWidth {
        /// Sides affected by the border width.
        edge: SpacingEdge,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A directional border-radius utility.
    RadiusEdge {
        /// Sides affected by the radius.
        edge: SpacingEdge,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A sibling spacing utility.
    Space {
        /// Axis affected by sibling spacing.
        edge: SpacingEdge,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A sibling divider utility.
    Divide {
        /// Axis affected by the divider.
        edge: SpacingEdge,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A sibling divider color or style utility.
    DivideStyleColor {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A utility that sets both width and height.
    SizeBoth {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A grid span utility.
    GridSpan {
        /// Whether this is a row span rather than a column span.
        row: bool,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A grid line start/end utility.
    GridLine {
        /// Whether this is a row line rather than a column line.
        row: bool,
        /// Whether this is a start rather than an end line.
        start: bool,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A composable mask gradient or edge utility.
    Mask {
        /// Mask operation emitted by the utility.
        kind: MaskKind,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A parameterized object-position utility.
    ObjectPosition {
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A declarative one-property value utility.
    Functional {
        /// CSS property emitted by the family.
        property: String,
        /// Namespace used to resolve the primary value.
        namespace: ValueNamespace,
        /// Whether a value must be present.
        required: bool,
        /// Whether negative values are accepted.
        negative: bool,
        /// Stable utility ordering rank.
        order: u16,
    },
    /// A declarative multi-declaration value utility using `{{value}}` substitution.
    Match {
        /// CSS declaration templates emitted by the family.
        declarations: Vec<(String, String)>,
        /// Namespace used to resolve the primary value.
        namespace: ValueNamespace,
        /// Whether a value must be present.
        required: bool,
        /// Whether negative values are accepted.
        negative: bool,
        /// Stable utility ordering rank.
        order: u16,
    },
}

impl UtilityDefinition {
    /// Creates a fixed property/value utility definition.
    #[must_use]
    pub fn static_declaration(
        property: impl Into<String>,
        value: impl Into<String>,
        order: u16,
    ) -> Self {
        Self::Static { property: property.into(), value: value.into(), order }
    }

    /// Creates the dual-purpose `flex` utility definition.
    #[must_use]
    pub const fn flex(order: u16) -> Self {
        Self::Flex { order }
    }

    /// Creates a fixed utility that emits multiple declarations.
    #[must_use]
    pub fn composite(declarations: Vec<(String, String)>, order: u16) -> Self {
        Self::Composite { declarations, order }
    }

    /// Creates a parameterized line-clamping utility.
    #[must_use]
    pub const fn line_clamp(order: u16) -> Self {
        Self::LineClamp { order }
    }

    /// Creates a composable filter utility.
    #[must_use]
    pub const fn filter(kind: FilterKind, backdrop: bool, order: u16) -> Self {
        Self::Filter { kind, backdrop, order }
    }

    /// Creates a composable drop-shadow utility.
    #[must_use]
    pub const fn drop_shadow(order: u16) -> Self {
        Self::DropShadow { order }
    }

    /// Creates a composable transform utility.
    #[must_use]
    pub const fn transform(operation: TransformOperation, order: u16) -> Self {
        Self::Transform { operation, order }
    }

    /// Creates a composable ring utility.
    #[must_use]
    pub const fn ring(offset: bool, order: u16) -> Self {
        Self::Ring { offset, inset: false, order }
    }

    /// Creates a composable inset-ring width or color utility.
    #[must_use]
    pub const fn inset_ring(order: u16) -> Self {
        Self::Ring { offset: false, inset: true, order }
    }

    /// Creates a composable mask utility.
    #[must_use]
    pub const fn mask(kind: MaskKind, order: u16) -> Self {
        Self::Mask { kind, order }
    }

    /// Creates a sibling reverse-order custom property utility.
    #[must_use]
    pub fn reverse(variable: impl Into<String>, order: u16) -> Self {
        Self::Reverse { variable: variable.into(), order }
    }

    /// Creates a parameterized object-position utility.
    #[must_use]
    pub const fn object_position(order: u16) -> Self {
        Self::ObjectPosition { order }
    }

    /// Creates a functional one-property utility backed by a value namespace.
    #[must_use]
    pub fn functional(
        property: impl Into<String>,
        namespace: ValueNamespace,
        required: bool,
        negative: bool,
        order: u16,
    ) -> Self {
        Self::Functional { property: property.into(), namespace, required, negative, order }
    }

    /// Creates a declarative multi-declaration utility backed by a typed value namespace.
    ///
    /// Each declaration template uses `{{value}}` as the substitution marker for the resolved
    /// candidate value.
    #[must_use]
    pub fn match_utility(
        declarations: Vec<(String, String)>,
        namespace: ValueNamespace,
        required: bool,
        negative: bool,
        order: u16,
    ) -> Self {
        Self::Match { declarations, namespace, required, negative, order }
    }

    /// Returns a canonical semantic fingerprint for this definition.
    ///
    /// The representation is deliberately version-independent of Rust's formatting traits. Field
    /// tags, lengths, enum names, and values are encoded in the order defined by this method.
    #[must_use]
    pub fn fingerprint(&self) -> u64 {
        let mut hash = 0xcbf29ce484222325_u64;
        match self {
            Self::Static { property, value, order } => {
                hash = hash_tag(hash, 0);
                hash = hash_text(hash, property);
                hash = hash_text(hash, value);
                hash_u16(hash, *order)
            }
            Self::Flex { order } => hash_u16(hash_tag(hash, 27), *order),
            Self::Composite { declarations, order } => {
                hash = hash_tag(hash, 1);
                hash = hash_usize(hash, declarations.len());
                for (property, value) in declarations {
                    hash = hash_text(hash, property);
                    hash = hash_text(hash, value);
                }
                hash_u16(hash, *order)
            }
            Self::LineClamp { order } => hash_u16(hash_tag(hash, 18), *order),
            Self::Filter { kind, backdrop, order } => {
                hash = hash_tag(hash, 19);
                hash = hash_tag(hash, filter_kind_tag(*kind));
                hash = hash_bool(hash, *backdrop);
                hash_u16(hash, *order)
            }
            Self::DropShadow { order } => hash_u16(hash_tag(hash, 20), *order),
            Self::Transform { operation, order } => {
                hash = hash_tag(hash, 21);
                hash = hash_tag(hash, transform_operation_tag(*operation));
                hash_u16(hash, *order)
            }
            Self::Ring { offset, inset, order } => {
                hash = hash_tag(hash, 22);
                hash = hash_bool(hash, *offset);
                hash = hash_bool(hash, *inset);
                hash_u16(hash, *order)
            }
            Self::Spacing { margin, edge, order } => {
                hash = hash_tag(hash, 2);
                hash = hash_bool(hash, *margin);
                hash = hash_tag(hash, spacing_edge_tag(*edge));
                hash_u16(hash, *order)
            }
            Self::Reverse { variable, order } => {
                hash = hash_tag(hash, 25);
                hash = hash_text(hash, variable);
                hash_u16(hash, *order)
            }
            Self::Gap { edge, order } => {
                hash = hash_tag(hash, 3);
                hash = hash_tag(hash, spacing_edge_tag(*edge));
                hash_u16(hash, *order)
            }
            Self::Size { dimension, order } => {
                hash = hash_tag(hash, 4);
                hash = hash_tag(hash, dimension_tag(*dimension));
                hash_u16(hash, *order)
            }
            Self::Color { kind, order } => {
                hash = hash_tag(hash, 5);
                hash = hash_tag(hash, color_kind_tag(*kind));
                hash_u16(hash, *order)
            }
            Self::Radius { order } => hash_u16(hash_tag(hash, 6), *order),
            Self::AlignItems { order } => hash_u16(hash_tag(hash, 7), *order),
            Self::JustifyContent { order } => hash_u16(hash_tag(hash, 8), *order),
            Self::GridColumns { order } => hash_u16(hash_tag(hash, 9), *order),
            Self::BorderWidth { edge, order } => {
                hash = hash_tag(hash, 10);
                hash = hash_tag(hash, spacing_edge_tag(*edge));
                hash_u16(hash, *order)
            }
            Self::RadiusEdge { edge, order } => {
                hash = hash_tag(hash, 11);
                hash = hash_tag(hash, spacing_edge_tag(*edge));
                hash_u16(hash, *order)
            }
            Self::Space { edge, order } => {
                hash = hash_tag(hash, 12);
                hash = hash_tag(hash, spacing_edge_tag(*edge));
                hash_u16(hash, *order)
            }
            Self::Divide { edge, order } => {
                hash = hash_tag(hash, 13);
                hash = hash_tag(hash, spacing_edge_tag(*edge));
                hash_u16(hash, *order)
            }
            Self::DivideStyleColor { order } => hash_u16(hash_tag(hash, 24), *order),
            Self::SizeBoth { order } => hash_u16(hash_tag(hash, 14), *order),
            Self::GridSpan { row, order } => {
                hash = hash_tag(hash, 15);
                hash = hash_bool(hash, *row);
                hash_u16(hash, *order)
            }
            Self::GridLine { row, start, order } => {
                hash = hash_tag(hash, 16);
                hash = hash_bool(hash, *row);
                hash = hash_bool(hash, *start);
                hash_u16(hash, *order)
            }
            Self::Mask { kind, order } => {
                hash = hash_tag(hash, 23);
                match kind {
                    MaskKind::GradientStop { gradient, stop } => {
                        hash = hash_tag(hash, 0);
                        hash = hash_tag(hash, mask_gradient_tag(*gradient));
                        hash = hash_bool(hash, *stop == MaskStop::To);
                    }
                    MaskKind::EdgeStop { edges, stop } => {
                        hash = hash_tag(hash, 1);
                        hash = hash_usize(hash, edges.len());
                        for edge in *edges {
                            hash = hash_text(hash, edge);
                        }
                        hash = hash_bool(hash, *stop == MaskStop::To);
                    }
                    MaskKind::LinearPosition => hash = hash_tag(hash, 2),
                    MaskKind::RadialSize => hash = hash_tag(hash, 3),
                    MaskKind::RadialPosition => hash = hash_tag(hash, 4),
                    MaskKind::ConicPosition => hash = hash_tag(hash, 5),
                }
                hash_u16(hash, *order)
            }
            Self::ObjectPosition { order } => hash_u16(hash_tag(hash, 28), *order),
            Self::Functional { property, namespace, required, negative, order } => {
                hash = hash_tag(hash, 17);
                hash = hash_text(hash, property);
                hash = hash_text(hash, namespace.as_str());
                hash = hash_bool(hash, *required);
                hash = hash_bool(hash, *negative);
                hash_u16(hash, *order)
            }
            Self::Match { declarations, namespace, required, negative, order } => {
                hash = hash_tag(hash, 26);
                hash = hash_usize(hash, declarations.len());
                for (property, value) in declarations {
                    hash = hash_text(hash, property);
                    hash = hash_text(hash, value);
                }
                hash = hash_text(hash, namespace.as_str());
                hash = hash_bool(hash, *required);
                hash = hash_bool(hash, *negative);
                hash_u16(hash, *order)
            }
        }
    }

    pub(super) fn order(&self) -> u16 {
        match self {
            Self::Static { order, .. }
            | Self::Flex { order }
            | Self::Composite { order, .. }
            | Self::LineClamp { order }
            | Self::Filter { order, .. }
            | Self::DropShadow { order }
            | Self::Transform { order, .. }
            | Self::Ring { order, .. }
            | Self::Spacing { order, .. }
            | Self::Reverse { order, .. }
            | Self::Gap { order, .. }
            | Self::Size { order, .. }
            | Self::Color { order, .. }
            | Self::Radius { order }
            | Self::AlignItems { order }
            | Self::JustifyContent { order }
            | Self::GridColumns { order }
            | Self::BorderWidth { order, .. }
            | Self::RadiusEdge { order, .. }
            | Self::Space { order, .. }
            | Self::Divide { order, .. }
            | Self::DivideStyleColor { order }
            | Self::SizeBoth { order }
            | Self::GridSpan { order, .. }
            | Self::GridLine { order, .. }
            | Self::Mask { order, .. }
            | Self::ObjectPosition { order }
            | Self::Functional { order, .. }
            | Self::Match { order, .. } => *order,
        }
    }
}

fn hash_tag(hash: u64, tag: u8) -> u64 {
    fnv1a(hash, &[tag])
}

fn hash_bool(hash: u64, value: bool) -> u64 {
    hash_tag(hash, u8::from(value))
}

fn hash_u16(hash: u64, value: u16) -> u64 {
    fnv1a(hash, &value.to_le_bytes())
}

fn hash_usize(hash: u64, value: usize) -> u64 {
    hash_usize_bytes(hash, value)
}

fn hash_text(hash: u64, value: &str) -> u64 {
    let hash = hash_usize_bytes(hash, value.len());
    fnv1a(hash, value.as_bytes())
}

fn hash_usize_bytes(hash: u64, value: usize) -> u64 {
    fnv1a(hash, &u64::try_from(value).unwrap_or(u64::MAX).to_le_bytes())
}

fn mask_gradient_tag(gradient: MaskGradient) -> u8 {
    match gradient {
        MaskGradient::Linear => 0,
        MaskGradient::Radial => 1,
        MaskGradient::Conic => 2,
    }
}

fn spacing_edge_tag(edge: SpacingEdge) -> u8 {
    match edge {
        SpacingEdge::All => 0,
        SpacingEdge::X => 1,
        SpacingEdge::Y => 2,
        SpacingEdge::Top => 3,
        SpacingEdge::Right => 4,
        SpacingEdge::Bottom => 5,
        SpacingEdge::Left => 6,
        SpacingEdge::Start => 7,
        SpacingEdge::End => 8,
    }
}

fn transform_operation_tag(operation: TransformOperation) -> u8 {
    match operation {
        TransformOperation::Translate => 0,
        TransformOperation::TranslateX => 1,
        TransformOperation::TranslateY => 2,
        TransformOperation::TranslateZ => 3,
        TransformOperation::Rotate => 4,
        TransformOperation::RotateX => 5,
        TransformOperation::RotateY => 6,
        TransformOperation::RotateZ => 7,
        TransformOperation::Scale => 8,
        TransformOperation::ScaleX => 9,
        TransformOperation::ScaleY => 10,
        TransformOperation::ScaleZ => 11,
        TransformOperation::Skew => 12,
        TransformOperation::SkewX => 13,
        TransformOperation::SkewY => 14,
    }
}

fn filter_kind_tag(kind: FilterKind) -> u8 {
    match kind {
        FilterKind::Blur => 0,
        FilterKind::Brightness => 1,
        FilterKind::Contrast => 2,
        FilterKind::Grayscale => 3,
        FilterKind::HueRotate => 4,
        FilterKind::Invert => 5,
        FilterKind::Opacity => 6,
        FilterKind::Saturate => 7,
        FilterKind::Sepia => 8,
    }
}

fn dimension_tag(dimension: Dimension) -> u8 {
    match dimension {
        Dimension::Width => 0,
        Dimension::Height => 1,
        Dimension::MinWidth => 2,
        Dimension::MaxWidth => 3,
        Dimension::MinHeight => 4,
        Dimension::MaxHeight => 5,
    }
}

fn color_kind_tag(kind: ColorKind) -> u8 {
    match kind {
        ColorKind::Background => 0,
        ColorKind::Text => 1,
        ColorKind::Border => 2,
    }
}

fn fnv1a(mut hash: u64, bytes: &[u8]) -> u64 {
    for byte in bytes {
        hash ^= u64::from(*byte);
        hash = hash.wrapping_mul(0x100000001b3);
    }
    hash
}
