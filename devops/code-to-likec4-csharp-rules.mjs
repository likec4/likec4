/**
 * How ASP.NET Core MVC discovers controller actions and their routes, one rule per row: `routes` is what
 * ASP.NET Core 9 serves for the C# in `source`. The rules come from `DefaultApplicationModelProvider`
 * (`IsAction`, `CreateActionModel`, `CreateSelectors`) and `ControllerFeatureProvider` in dotnet/aspnetcore,
 * under src/Mvc/Mvc.Core/src.
 */
export const csharpActionRules = [
  // Attribute syntax
  {
    rule: 'braces, brackets and strings in an attribute do not hide the attributes around it',
    source: `
      [Route("api/[controller]")]
      public class ProbeController : ControllerBase
      {
          [ActionName("health")]
          [Tags(new[] { "a" })]
          [HttpGet("[action]")]
          public IActionResult Probe() => Ok();

          [Tags(new[] { "]", "}" }), HttpGet("[action]"), ActionName("ready")]
          public IActionResult Ready2() => Ok();

          [ProducesResponseType<Dictionary<string, int>>(200), HttpGet("typed")]
          public IActionResult Typed() => Ok();

          [HttpGet("noted")]
          [Obsolete("; } [HttpPost(\\"fake\\")] {")]
          public IActionResult Noted() => Ok();
      }`,
    routes: ['GET /api/Probe/health', 'GET /api/Probe/noted', 'GET /api/Probe/ready', 'GET /api/Probe/typed'],
  },
  {
    rule: 'attributes may be qualified, spelled with their Attribute suffix, or carry named arguments',
    source: `
      [RouteAttribute("api")]
      public class SpelledController : ControllerBase
      {
          [Microsoft.AspNetCore.Mvc.HttpGet(template: "a", Name = "A")]
          public IActionResult A() => Ok();

          [HttpPostAttribute("b", Order = 1)]
          public IActionResult B() => Ok();

          [HttpGet(Name = "C")]
          public IActionResult C() => Ok();

          [HttpGet("[action]"), ActionNameAttribute("renamed")]
          public IActionResult D() => Ok();
      }`,
    routes: ['GET /api', 'GET /api/a', 'GET /api/renamed', 'POST /api/b'],
  },
  {
    rule: 'attributes of a parameter or of the return value say nothing about the action',
    source: `
      [Route("api")]
      public class TargetsController : ControllerBase
      {
          [HttpPost("save")]
          [return: System.Diagnostics.CodeAnalysis.NotNull]
          public object Save([FromBody, Bind("A", "B")] Order order, [FromQuery(Name = "x")] string x = ")") => x;
      }`,
    routes: ['POST /api/save'],
  },
  {
    rule: 'the @ that lets a name be a keyword is not part of the name, but stays in strings',
    source: `
      public static class Routes { public const string @default = "x"; }
      [@RouteAttribute("[controller]/[action]")]
      public class @eventController : ControllerBase
      {
          public @eventController() { }
          public IActionResult @new() => Ok();
          public IActionResult @delegate(int @operator) => Ok();
          public IActionResult @static() => Ok();
          [ActionName(nameof(@static) + "2")] public IActionResult Again() => Ok();
          [HttpGet("/user@home/{@id}")] public IActionResult Home(string id = "a@b") => Ok();
          [HttpGet(@"/verbatim@")] public IActionResult Verbatim() => Ok();
      }`,
    routes: [
      'ALL /event/delegate',
      'ALL /event/new',
      'ALL /event/static',
      'ALL /event/static2',
      'GET /user@home/{@id}',
      'GET /verbatim@',
    ],
  },
  {
    rule: 'code left out by #if false is not read, not even as prose',
    source: `
      [Route("api")]
      public class LeftOutController : ControllerBase
      {
          [HttpGet("one")] public IActionResult One() => Ok();
      #if false
          TODO: we don't support this (yet
          [HttpGet("old")] public IActionResult Old() => Ok();
      #endif
          [HttpGet("two")] public IActionResult Two() => Ok();
      #if false
          } not yet
      #elif NET
          [HttpGet("three")] public IActionResult Three() => Ok();
      #else
          } not anymore
      #endif
      }`,
    routes: ['GET /api/one', 'GET /api/three', 'GET /api/two'],
  },
  // Which methods are actions
  {
    rule: 'only public, instance, non-generic methods are actions, even with route attributes',
    source: `
      [Route("api")]
      public class VisibilityController : ControllerBase
      {
          [HttpGet("private")] private IActionResult Private() => Ok();
          [HttpGet("implicit")] IActionResult Implicit() => Ok();
          [HttpGet("protected")] protected IActionResult Protected() => Ok();
          [HttpGet("internal")] internal IActionResult Internal() => Ok();
          [HttpGet("static")] public static string Static() => "";
          [HttpGet("generic")] public IActionResult Generic<T>(T value) => Ok();
          [HttpGet("public")] public IActionResult Public() => Ok(Private());
      }`,
    routes: ['GET /api/public'],
  },
  {
    rule: '[NonAction] wins over route attributes, and an override inherits it',
    source: `
      [Route("api")]
      public abstract class HelperBase : ControllerBase
      {
          [NonAction] public virtual string Inherited() => "";
          [HttpGet("a")] public virtual string TakenAway() => "";
          [HttpGet("b")] public virtual string TakenAwayToo() => "";
      }
      public class HelperController : HelperBase
      {
          [HttpGet("inherited")] public override string Inherited() => "";
          [NonAction] public override string TakenAway() => "";
          [NonActionAttribute] public override string TakenAwayToo() => "";
          [NonAction, HttpGet("own")] public string Own() => "";
          [HttpGet("kept")] public string Kept() => "";
      }`,
    routes: ['GET /api/kept'],
  },
  {
    rule: 'overrides of framework methods and Dispose() are not actions',
    source: `
      public class FrameworkController : Controller
      {
          public override string ToString() => "";
          public override void OnActionExecuting(Microsoft.AspNetCore.Mvc.Filters.ActionExecutingContext context) { }
          public IActionResult Index() => View();
      }
      public class DisposableController : ControllerBase, IDisposable
      {
          public void Dispose() { }
          public IActionResult Index() => Ok();
      }`,
    routes: ['ALL /Disposable/Index', 'ALL /Framework/Index'],
  },
  {
    rule: 'a Dispose() that cannot implement IDisposable is an action',
    source: `
      [Route("[controller]/[action]")] public class PlainController : ControllerBase
      {
          [HttpPost] public IActionResult Dispose() => Ok();
          [HttpDelete] public void Dispose(int id) { }
      }
      [Route("[controller]/[action]")] public class HidingController : Controller
      {
          public new Task<string> Dispose() => Task.FromResult("");
      }
      [Route("[controller]/[action]")] public class ExplicitController : ControllerBase, IDisposable
      {
          void IDisposable.Dispose() { }
          public IActionResult Dispose() => Ok();
      }`,
    routes: ['ALL /Explicit/Dispose', 'ALL /Hiding/Dispose', 'DELETE /Plain/Dispose', 'POST /Plain/Dispose'],
  },
  {
    rule: 'Dispose() is not an action when IDisposable comes from an interface or a base class',
    source: `
      public interface IThing : IDisposable { }
      [Route("[controller]/[action]")] public class ThingController : ControllerBase, IThing
      {
          public virtual void Dispose() { }
          public string Get() => "";
      }
      public class ChildController : ThingController
      {
          public override void Dispose() { }
      }`,
    routes: ['ALL /Child/Get', 'ALL /Thing/Get'],
  },
  {
    rule: 'only methods are actions: not properties, fields, constructors, delegates or nested types',
    source: `
      [Route("api/[action]")]
      public class MembersController : ControllerBase
      {
          private readonly Dictionary<string, Func<int, int>> _map = new() { ["a"] = (x) => { return x; } };
          public MembersController() : this(1) { }
          public MembersController(int size) { Size = size; }
          public int Size { get; set; } = Math.Max(1, 2);
          public Func<int> Lazy => () => { return 1; };
          public string this[int index] { get { return ""; } set { } }
          public delegate void Changed(int value);
          public event Changed? OnChanged;
          public record Nested(int Id) { public int Twice() => Id * 2; }
          public static bool operator ==(MembersController a, MembersController b) { return true; }
          public static bool operator !=(MembersController a, MembersController b) { return false; }
          public (int Id, string Name) Pair() => (1, "");
          public Task<(int, Dictionary<string, int>)> Deep() => throw new Exception();
          public object Lambda() => new { A = Size < 2, B = new { C = 1 } };
          public object Last() { return new object(); }
      }`,
    routes: ['ALL /api/Deep', 'ALL /api/Lambda', 'ALL /api/Last', 'ALL /api/Pair'],
  },
  // Overrides
  {
    rule: 'an override without route attributes keeps the routes of the method it overrides',
    source: `
      [Route("api/[controller]")]
      public abstract class QuietBase : ControllerBase
      {
          [HttpGet("virtual")] public virtual IActionResult Virtual() => Ok();
          [HttpGet("abstract")] public abstract IActionResult Abstract();
      }
      public class QuietController : QuietBase
      {
          public override IActionResult Virtual() => Ok();
          public override IActionResult Abstract() => Ok();
      }`,
    routes: ['GET /api/Quiet/abstract', 'GET /api/Quiet/virtual'],
  },
  {
    rule: 'route attributes of an override replace all those of the method it overrides',
    source: `
      [Route("api")]
      public abstract class ReplacedBase : ControllerBase
      {
          [HttpGet("old"), HttpPost("old")] public virtual IActionResult Get() => Ok();
          [HttpGet("old/{id}")] public virtual IActionResult Get(int id) => Ok();
      }
      public class ReplacedController : ReplacedBase
      {
          [HttpGet("new")] public override IActionResult Get() => Ok();
      }`,
    routes: ['GET /api/new', 'GET /api/old/{id}'],
  },
  {
    rule: 'an override of an override takes the routes of the first declaration, and the nearest [ActionName]',
    source: `
      public abstract class FirstBase : ControllerBase
      {
          [HttpGet("first/[action]"), ActionName("one")] public virtual IActionResult Get() => Ok();
      }
      public abstract class SecondBase : FirstBase
      {
          [HttpGet("second/[action]"), ActionName("two")] public override IActionResult Get() => Ok();
      }
      public class ThirdController : SecondBase
      {
          public override IActionResult Get() => Ok();
      }
      public class FourthController : SecondBase { }`,
    routes: ['GET /first/two', 'GET /second/two'],
  },
  {
    rule: 'an override may change only the action name, or only the routes and keep the inherited [ActionName]',
    source: `
      public abstract class NamedBase : ControllerBase
      {
          [HttpGet("[action]")] public virtual IActionResult Get() => Ok();
          [HttpPut("old/[action]"), ActionName("Write")] public virtual IActionResult Put() => Ok();
      }
      public class NamedController : NamedBase
      {
          [ActionName("Read")] public override IActionResult Get() => Ok();
          [HttpPut("new/[action]")] public override IActionResult Put() => Ok();
      }`,
    routes: ['GET /Read', 'PUT /new/Write'],
  },
  {
    rule: 'inherited overloads stay actions, whatever their routes and names',
    source: `
      public abstract class OverloadBase : ControllerBase
      {
          [HttpGet("[action]"), ActionName("ById")] public IActionResult Get(int id) => Ok();
      }
      public class OverloadController : OverloadBase
      {
          [HttpGet("[action]"), ActionName("ByName")] public IActionResult Get(string name) => Ok();
      }`,
    routes: ['GET /ById', 'GET /ByName'],
  },
  {
    rule: 'a method that hides an inherited one with new does not take its route away',
    source: `
      public abstract class HiddenBase : ControllerBase
      {
          [HttpGet("old")] public IActionResult Get() => Ok();
      }
      public class HiddenController : HiddenBase
      {
          [HttpGet("new")] public new IActionResult Get() => Ok();
      }`,
    routes: ['GET /new', 'GET /old'],
  },
  // Which overload an override replaces
  {
    rule: 'overloads are told apart by their full generic parameter types',
    source: `
      public abstract class DictionaryBase : ControllerBase
      {
          [HttpPost("a")] public virtual IActionResult Get(Dictionary<string, string> d) => Ok();
          [HttpPost("b")] public virtual IActionResult Get(Dictionary<int, string> d) => Ok();
          [HttpPost("c")] public virtual IActionResult Get(Dictionary<int, List<string>> d, (int A, string B) p) => Ok();
      }
      public class DictionaryController : DictionaryBase
      {
          [HttpPost("b2")] public override IActionResult Get(Dictionary<int, string> d) => Ok();
          [HttpPost("c2")]
          public override IActionResult Get([FromBody] Dictionary<int,List<string>> data, (int A, string B) pair) => Ok();
      }`,
    routes: ['POST /a', 'POST /b2', 'POST /c2'],
  },
  {
    rule: 'overloads are told apart by nullable value types, but not by nullable references, names or aliases',
    source: `
      public abstract class NullableBase : ControllerBase
      {
          [HttpGet("a")] public virtual IActionResult Get(int? id) => Ok();
          [HttpGet("b")] public virtual IActionResult Get(int id) => Ok();
          [HttpGet("c")] public virtual IActionResult Get(string name, params int[] ids) => Ok();
          [HttpGet("d")] public virtual IActionResult Get(DateTime from, CancellationToken token = default) => Ok();
      }
      public class NullableController : NullableBase
      {
          [HttpGet("b2")] public override IActionResult Get(int id) => Ok();
          [HttpGet("c2")] public override IActionResult Get(String? text, int[] ids) => Ok();
          [HttpGet("d2")] public override IActionResult Get(System.DateTime since, CancellationToken t) => Ok();
      }`,
    routes: ['GET /a', 'GET /b2', 'GET /c2', 'GET /d2'],
  },
  {
    rule: 'an override may name its types and parameters with an @, or not',
    source: `
      public class @event { }
      public class Order { }
      public abstract class @base<T> : ControllerBase
      {
          [HttpGet("a")] public virtual IActionResult Get(int x) => Ok();
          [HttpGet("b")] public virtual IActionResult Get(string s) => Ok();
          [HttpGet("c")] public virtual IActionResult Get(string s, int y) => Ok();
          [HttpPost("d")] public virtual IActionResult Save(@event e) => Ok();
          [HttpPost("e")] public virtual IActionResult Save(T e) => Ok();
      }
      public class VerbatimController : @base<Order>
      {
          [HttpGet("a2")] public override IActionResult Get(int @from) => Ok();
          [HttpGet("c2")] public override IActionResult Get([FromQuery] string @event, int @class = 1) => Ok();
          [HttpPost("d2")] public override IActionResult Save(@event e) => Ok();
          [HttpPost("e2")] public override IActionResult Save(@Order e) => Ok();
      }`,
    routes: ['GET /a2', 'GET /b', 'GET /c2', 'POST /d2', 'POST /e2'],
  },
  {
    rule: 'overloads whose parameter types differ only by namespace are told apart',
    source: `
      namespace A { public class Order { } }
      namespace B { public class Order { } }
      public abstract class QualifiedBase<T> : ControllerBase
      {
          [HttpPost("one-a")] public virtual IActionResult One(A.Order x) => Ok();
          [HttpPost("one-b")] public virtual IActionResult One(B.Order x) => Ok();
          [HttpPost("many-a")] public virtual IActionResult Many(List<A.Order> x) => Ok();
          [HttpPost("many-b")] public virtual IActionResult Many(List<B.Order> x) => Ok();
          [HttpPost("null-a")] public virtual IActionResult Null(A.Order? x) => Ok();
          [HttpPost("null-b")] public virtual IActionResult Null(B.Order? x) => Ok();
          [HttpPost("arg-a")] public virtual IActionResult Arg(T x) => Ok();
          [HttpPost("arg-b")] public virtual IActionResult Arg(B.Order x) => Ok();
          [HttpPost("system-a")] public virtual IActionResult Known(System.String x) => Ok();
          [HttpPost("system-b")] public virtual IActionResult Known(global::System.Guid x) => Ok();
      }
      public class QualifiedController : QualifiedBase<A.Order>
      {
          [HttpPost("one")] public override IActionResult One(A.Order x) => Ok();
          [HttpPost("many")] public override IActionResult Many(List<A.Order> x) => Ok();
          [HttpPost("null")] public override IActionResult Null(A.Order x) => Ok();
          [HttpPost("arg")] public override IActionResult Arg(A.Order x) => Ok();
          [HttpPost("string")] public override IActionResult Known(string x) => Ok();
          [HttpPost("guid")] public override IActionResult Known(Guid x) => Ok();
      }`,
    routes: [
      'POST /arg',
      'POST /arg-b',
      'POST /guid',
      'POST /many',
      'POST /many-b',
      'POST /null',
      'POST /null-b',
      'POST /one',
      'POST /one-b',
      'POST /string',
    ],
  },
  {
    rule: 'type arguments are filled in through all generic bases before comparing overloads',
    source: `
      public abstract class CrudBase<TEntity, TKey> : ControllerBase where TEntity : class
      {
          [HttpPost("entity")] public virtual IActionResult Put(TEntity value) => Ok();
          [HttpPost("key")] public virtual IActionResult Put(TKey value) => Ok();
          [HttpPost("entities")] public virtual IActionResult Put(List<TEntity> values) => Ok();
          [HttpPost("keys")] public virtual IActionResult Put(List<TKey> values) => Ok();
      }
      public abstract class SwappedBase<TKey, T>(int size) : CrudBase<Dictionary<TKey, T>, T>
          where TKey : notnull
      {
          public int Size => size;
      }
      public class SwappedController() : SwappedBase<Guid, Order>(1)
      {
          [HttpPost("entity2")] public override IActionResult Put(Dictionary<Guid, Order> value) => Ok();
          public override IActionResult Put(Order value) => Ok();
          [NonAction] public override IActionResult Put(List<Order> values) => Ok();
      }`,
    routes: ['POST /entities', 'POST /entity2', 'POST /key'],
  },
  {
    rule: 'a base class and its generic namesake are two classes',
    source: `
      [Route("api/[controller]")]
      public abstract class EntityBase : ControllerBase
      {
          [HttpGet("ping")] public virtual IActionResult Ping() => Ok();
      }
      public abstract class EntityBase<T> : EntityBase
      {
          [HttpPost] public virtual IActionResult Save(T value) => Ok();
      }
      public class PlainController : EntityBase { }
      public class EntityController : EntityBase<Order>
      {
          [HttpPut] public override IActionResult Save(Order value) => Ok();
      }`,
    routes: ['GET /api/Entity/ping', 'GET /api/Plain/ping', 'PUT /api/Entity'],
  },
  // Which types are controllers
  {
    rule: 'the parts of a partial class add up',
    source: `
      [Route("api")] public partial class PartialController
      {
          [HttpGet("a")] public IActionResult A() => Ok();
      }
      public partial class PartialController : ControllerBase
      {
          [HttpGet("b")] public IActionResult B() => Ok();
      }`,
    routes: ['GET /api/a', 'GET /api/b'],
  },
  {
    rule: 'abstract, generic, [NonController] and nested classes and interfaces serve nothing',
    source: `
      [Route("abstract")] public abstract class AbstractController : ControllerBase
      {
          [HttpGet("a")] public IActionResult Get() => Ok();
      }
      [Route("generic")] public class GenericController<T> : ControllerBase
      {
          [HttpGet("g")] public IActionResult Get() => Ok();
      }
      [NonController, Route("non")] public class NotAController : ControllerBase
      {
          [HttpGet("n")] public IActionResult Get() => Ok();
      }
      public interface IServed { [HttpGet("i")] IActionResult Get(); }
      [Route("served")] public class ServedController : ControllerBase, IServed
      {
          public IActionResult Get() => Ok();
          [Route("nested")] public class InnerController : ControllerBase
          {
              [HttpGet("x")] public IActionResult Get() => Ok();
          }
      }`,
    routes: ['ALL /served'],
  },
  {
    rule: 'a class without the Controller suffix is a controller through its base or its attribute',
    source: `
      [Route("[controller]")] public class Status : ControllerBase
      {
          public IActionResult Get() => Ok();
      }
      [ApiController, Route("[controller]")] public class Plain
      {
          public string Get() => "";
      }
      public class Service
      {
          public string Get() => "";
      }`,
    routes: ['ALL /Plain', 'ALL /Status'],
  },
  // Templates
  {
    rule: '[Route] comes from the nearest class that has some, all of them',
    source: `
      [Route("v1"), Route("v2")] public abstract class VersionedBase : ControllerBase
      {
          [HttpGet("health")] public IActionResult Health() => Ok();
          [HttpGet("/ping"), HttpGet("~/pong")] public IActionResult Ping() => Ok();
      }
      public class InheritingController : VersionedBase { }
      [Route("own")] public class OwnController : VersionedBase { }`,
    routes: [
      'GET /own/health',
      'GET /ping',
      'GET /ping',
      'GET /pong',
      'GET /pong',
      'GET /v1/health',
      'GET /v2/health',
    ],
  },
  {
    rule: 'verbs without a template join a [Route], or answer on the controller route next to other verbs',
    source: `
      [Route("api")] public class VerbsController : ControllerBase
      {
          [HttpGet, HttpHead, Route("joined")] public IActionResult Joined() => Ok();
          [HttpGet, HttpPost("create")] public IActionResult Both() => Ok();
          [AcceptVerbs("DELETE")] public IActionResult Remove() => Ok();
          [Route("any")] public IActionResult Any() => Ok();
      }`,
    routes: [
      'ALL /api/any',
      'DELETE /api',
      'GET /api',
      'GET,HEAD /api/joined',
      'POST /api/create',
    ],
  },
  {
    rule: '[AcceptVerbs] takes its verbs from strings and constants, not from its Route and Name',
    source: `
      public static class Verbs { public const string Get = "GET"; }
      [Route("api")] public class AcceptController : ControllerBase
      {
          [AcceptVerbs(Verbs.Get, "Post", Route = "delete")] public IActionResult Both() => Ok();
          [AcceptVerbs("PURGE", Name = "PurgeAll")] public IActionResult Purge() => Ok();
      }`,
    routes: ['GET,POST /api/delete', 'PURGE /api'],
  },
  {
    rule: 'tokens are replaced by the names of the controller, area and action, whose Async suffix is dropped',
    source: `
      [Area("Admin")]
      [Route("[area]/[controller]/[action]")]
      public class TokensController : ControllerBase
      {
          public Task<IActionResult> ListAsync() => throw new Exception();
          [HttpGet, ActionName(nameof(ReadAsync))] public Task<IActionResult> ReadAsync() => throw new Exception();
      }`,
    routes: ['ALL /Admin/Tokens/List', 'GET /Admin/Tokens/ReadAsync'],
  },
]
